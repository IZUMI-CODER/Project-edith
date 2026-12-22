package com.projectedith.alert

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.AudioTrack
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Log
import java.io.File
import kotlin.concurrent.thread

/**
 * Rings until answered, stopped by the sender, or out of time. Plays on the alarm stream,
 * which the silent switch doesn't mute, turns that stream to max, and with Do Not Disturb
 * access lets alarms through for as long as it rings. Everything is put back after.
 *
 * It tells the family "ringing" only once the speaker is really playing.
 */
class AlarmService : Service() {

    companion object {
        private const val ACTION_START = "com.projectedith.alert.START"
        private const val ACTION_ANSWER = "com.projectedith.alert.ANSWER"
        private const val ACTION_REPLAY_VOICE = "com.projectedith.alert.REPLAY_VOICE"
        private const val EXTRA_REPLY = "reply"
        private const val SOUND_BEFORE_VOICE_MS = 5000L
        private const val WAIT_FOR_VOICE_MS = 25_000L
        private const val CHECK_SOUND_MS = 400L
        private const val TAG = "AlarmService"

        const val REPLY_OK = "ok"
        const val REPLY_COMING = "coming"

        /** The alert ringing right now, if any. */
        @Volatile
        var current: Alert? = null
            private set

        /** True once a voice message has downloaded and can be replayed. */
        @Volatile
        var voiceReady = false
            private set

        /** The alert screen, watching for a different alert or the end of this one. */
        var onChange: ((Alert?) -> Unit)? = null

        fun start(ctx: Context, alert: Alert) {
            val intent = alert.putInto(Intent(ctx, AlarmService::class.java).setAction(ACTION_START))
            try {
                ctx.startForegroundService(intent)
            } catch (e: Exception) {
                // Android 12+ may refuse to start this from the background. An alarm-clock
                // alarm is always allowed to, and the full-screen notification is a third way.
                Log.w(TAG, "start refused, using the alarm clock", e)
                val viaClock = ringViaAlarmClock(ctx, intent, alert)
                Notifications.showFallback(ctx, alert)
                Prefs.logMore(ctx, if (viaClock) "started by alarm clock" else "Android blocked the alarm")
                if (!viaClock) Reports.add(ctx, alert, Reports.PROBLEM, problem = "blocked")
            }
        }

        private fun ringViaAlarmClock(ctx: Context, intent: Intent, alert: Alert): Boolean {
            val am = ctx.getSystemService(AlarmManager::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) return false
            return try {
                val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
                val ring = PendingIntent.getForegroundService(ctx, 10, intent, flags)
                val show = PendingIntent.getActivity(ctx, 11, AlertActivity.intent(ctx, alert, startAlarm = false), flags)
                am.setAlarmClock(AlarmManager.AlarmClockInfo(System.currentTimeMillis() + 1000, show), ring)
                true
            } catch (e: Exception) {
                Log.w(TAG, "alarm clock failed", e)
                false
            }
        }

        fun answerIntent(ctx: Context, reply: String?): Intent =
            Intent(ctx, AlarmService::class.java).setAction(ACTION_ANSWER).putExtra(EXTRA_REPLY, reply)

        /** Someone is here: the sound stops, but a voice message still plays once in full. */
        fun answer(ctx: Context, reply: String?) {
            runCatching { ctx.startService(answerIntent(ctx, reply)) }.onFailure { stop(ctx) }
        }

        fun replayVoice(ctx: Context) {
            runCatching { ctx.startService(Intent(ctx, AlarmService::class.java).setAction(ACTION_REPLAY_VOICE)) }
        }

        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, AlarmService::class.java))
            ctx.getSystemService(NotificationManager::class.java).cancel(Notifications.ALARM_ID)
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    private var track: AudioTrack? = null
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var focusRequest: AudioFocusRequest? = null
    private var savedVolume: Int? = null
    private var savedFilter: Int? = null
    private var voice: VoiceClip? = null
    private var voiceFor: String? = null
    private var voiceDue = false
    private var answered = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> Alert.from(intent)?.let { ring(it) } ?: stopSelf()
            ACTION_ANSWER -> if (current != null) answer(intent.getStringExtra(EXTRA_REPLY)) else stopSelf()
            ACTION_REPLAY_VOICE -> if (current != null) handler.post(playVoice) else stopSelf()
            else -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun ring(alert: Alert) {
        val before = current
        val busy = before != null && !answered && alert.kind.weight < before.kind.weight
        show(if (busy) before!! else alert)
        if (busy) {
            // Never let "come here" or a test talk over an emergency.
            Notifications.showMissed(this, alert)
            Reports.add(this, alert, Reports.PROBLEM, problem = "busy")
            return
        }
        openAlertScreen(alert)
        if (before == null) takeOverSound() else silence()
        current = alert
        answered = false
        voiceDue = false
        startSound(alert)
        startVibrating(alert.kind)
        handler.postDelayed(confirmRinging(alert, 5), CHECK_SOUND_MS)
        handler.postDelayed(outOfTime, alert.kind.ringMs)
        handler.postDelayed(soundDone, SOUND_BEFORE_VOICE_MS)
        if (alert.hasVoice) loadVoice(alert)
        onChange?.invoke(alert)
    }

    // The notification opens the alert over a locked phone. On one that's in use Android only
    // shows a banner, so ask directly too. Android ignores this when it doesn't allow it.
    private fun openAlertScreen(alert: Alert) {
        runCatching { startActivity(AlertActivity.intent(this, alert, startAlarm = false)) }
    }

    private fun show(alert: Alert) {
        val notification = Notifications.ringing(this, alert, startAlarm = false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(Notifications.ALARM_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(Notifications.ALARM_ID, notification)
        }
    }

    // ---- sound ----

    private fun takeOverSound() {
        val audio = getSystemService(AudioManager::class.java)
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.isNotificationPolicyAccessGranted && alarmsBlockedByDnd(nm)) {
            savedFilter = nm.currentInterruptionFilter
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
        }
        try {
            savedVolume = audio.getStreamVolume(AudioManager.STREAM_ALARM)
            audio.setStreamVolume(AudioManager.STREAM_ALARM, audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), 0)
        } catch (e: SecurityException) {
            Log.w(TAG, "could not raise alarm volume", e)
            savedVolume = null
        }
        focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(attrs)
            .build()
            .also { audio.requestAudioFocus(it) }
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "edith:alarm")
            .apply { acquire(Kind.EMERGENCY.ringMs + 60_000) }
    }

    private fun startSound(alert: Alert) {
        val sound = Sounds.forKind(this, alert.kind)
        if (Sounds.isReady(sound)) return playOwnSound(alert.kind)
        // Android has only just woken the app. The buzzing and the screen don't wait for this.
        thread(name = "edith-sound") {
            runCatching { Sounds.samples(sound) }
            handler.post { if (current === alert && !answered && player == null) playOwnSound(alert.kind) }
        }
    }

    private fun playOwnSound(kind: Kind) {
        try {
            track = Sounds.create(attrs, Sounds.forKind(this, kind), Sounds.volumeFor(this, kind)).also { it.play() }
        } catch (e: Exception) {
            Log.w(TAG, "own sound failed", e)
            useSystemSound(kind)
        }
    }

    private fun useSystemSound(kind: Kind) {
        player = try {
            MediaPlayer().apply {
                setAudioAttributes(attrs)
                setDataSource(this@AlarmService, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
                isLooping = true
                Sounds.volumeFor(this@AlarmService, kind).let { setVolume(it, it) }
                prepare()
                start()
            }
        } catch (e: Exception) {
            Log.e(TAG, "no alarm sound available", e)
            null
        }
    }

    /** Reports "ringing" once sound is coming out, not when it was merely asked for. */
    private fun confirmRinging(alert: Alert, triesLeft: Int, triedSystemSound: Boolean = false): Runnable = Runnable {
        if (current !== alert || answered) return@Runnable
        val playing = (track?.playbackHeadPosition ?: 0) > 0 || player?.isPlaying == true
        when {
            playing -> {
                Prefs.logMore(this, "ringing")
                Reports.add(this, alert, Reports.RINGING)
            }
            triesLeft > 0 -> handler.postDelayed(confirmRinging(alert, triesLeft - 1, triedSystemSound), CHECK_SOUND_MS)
            !triedSystemSound -> {
                if (player == null) useSystemSound(alert.kind)
                handler.postDelayed(confirmRinging(alert, 3, triedSystemSound = true), CHECK_SOUND_MS)
            }
            else -> {
                Prefs.logMore(this, "no sound came out")
                Reports.add(this, alert, Reports.PROBLEM, problem = "silent")
            }
        }
    }

    private fun startVibrating(kind: Kind) {
        val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSystemService(VibratorManager::class.java).defaultVibrator
        } else {
            getSystemService(Vibrator::class.java)
        }
        val pattern = when (kind) {
            Kind.EMERGENCY -> longArrayOf(0, 900, 250)
            Kind.CALL -> longArrayOf(0, 180, 160, 180, 1880)
            Kind.TEST -> longArrayOf(0, 120, 2880)
        }
        // Deprecated on API 33, but the AudioAttributes overload is what marks it as an alarm buzz.
        @Suppress("DEPRECATION")
        v.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs)
        vibrator = v
    }

    /** Stops everything belonging to the current alert, ready for another. */
    private fun silence() {
        handler.removeCallbacksAndMessages(null)
        voice?.cancel()
        voice = null
        voiceFor = null
        voiceReady = false
        track?.run { runCatching { stop() }; release() }
        track = null
        player?.run { runCatching { stop() }; release() }
        player = null
        vibrator?.cancel()
    }

    private val outOfTime = Runnable {
        val alert = current ?: return@Runnable stopSelf()
        if (!answered && alert.kind != Kind.TEST && alert.id.isNotEmpty()) {
            Prefs.logMore(this, "nobody answered")
            Reports.add(this, alert, Reports.PROBLEM, problem = "no_answer")
            Notifications.showMissed(this, alert)
        }
        stopSelf()
    }

    // ---- answering ----

    private fun answer(reply: String?) {
        val alert = current ?: return stopSelf()
        if (answered) return stopSelf() // a second tap stops the voice message too
        answered = true
        Prefs.logMore(this, "answered${reply?.let { ": $it" }.orEmpty()}")
        Reports.add(this, alert, Reports.DISMISSED)
        if (reply != null) Reports.add(this, alert, Reports.REPLIED, reply = reply)
        handler.removeCallbacksAndMessages(null)
        track?.pause()
        player?.pause()
        vibrator?.cancel()
        onChange?.invoke(null)
        val clip = voice
        when {
            clip != null && clip.isPlaying -> Unit // let it finish, then stop
            clip != null -> handler.post(playVoice)
            voiceFor != null -> handler.postDelayed(giveUp, WAIT_FOR_VOICE_MS) // still downloading
            else -> stopSelf()
        }
    }

    private val giveUp = Runnable { stopSelf() }

    // ---- voice message: sound for 5 s, voice, sound, voice, ... until answered ----

    private val soundDone = Runnable {
        voiceDue = true
        playNow()
    }

    private val playVoice = Runnable { playNow() }

    private fun playNow() {
        val clip = voice ?: return
        if (clip.isPlaying) return
        track?.pause()
        player?.pause()
        // Speech is far quieter than a steady tone at the same gain: +20 dB over the slider.
        val gain = minOf(1f, Sounds.volumeFor(this, current?.kind ?: Kind.CALL) * 10f)
        clip.play(attrs, gain) {
            if (clip !== voice) return@play
            if (answered) {
                stopSelf()
            } else {
                track?.play()
                player?.start()
                handler.postDelayed(playVoice, SOUND_BEFORE_VOICE_MS)
            }
        }
    }

    private fun loadVoice(alert: Alert) {
        voiceFor = alert.id
        val key = Prefs.key(this) ?: return
        val file = File(cacheDir, "voice-message")
        thread(name = "edith-voice") {
            // The sender's alert doesn't wait for the recording to upload, so it may not be there yet.
            repeat(12) { attempt ->
                if (voiceFor != alert.id) return@thread
                try {
                    Server.http.newCall(Server.request("/phone/voice/${alert.id}", key).build()).execute().use { r ->
                        check(r.isSuccessful) { "HTTP ${r.code}" }
                        file.outputStream().use { out -> r.body!!.byteStream().copyTo(out) }
                    }
                    handler.post { if (voiceFor == alert.id) voiceArrived(file) }
                    return@thread
                } catch (e: Exception) {
                    Log.w(TAG, "voice download ${attempt + 1}", e)
                    file.delete()
                    if (attempt == 11) {
                        Prefs.logMore(this, "voice message didn't download (${e.message})")
                        handler.post { if (answered) stopSelf() }
                    }
                    Thread.sleep(2000)
                }
            }
        }
    }

    private fun voiceArrived(file: File) {
        voice = try {
            VoiceClip.load(file)
        } catch (e: Exception) {
            Log.w(TAG, "can't read voice message", e)
            null
        }
        file.delete() // it's in memory now; nothing is kept on the phone
        val clip = voice ?: return if (answered) stopSelf() else Unit
        voiceReady = true
        Prefs.logMore(this, "voice message ready, ${clip.description}")
        if (voiceDue || answered) {
            handler.removeCallbacks(giveUp)
            handler.post(playVoice)
        }
    }

    private fun alarmsBlockedByDnd(nm: NotificationManager): Boolean = when (nm.currentInterruptionFilter) {
        NotificationManager.INTERRUPTION_FILTER_NONE -> true
        NotificationManager.INTERRUPTION_FILTER_PRIORITY ->
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                nm.notificationPolicy.priorityCategories and NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS == 0
        else -> false
    }

    override fun onDestroy() {
        silence()
        val audio = getSystemService(AudioManager::class.java)
        savedVolume?.let { runCatching { audio.setStreamVolume(AudioManager.STREAM_ALARM, it, 0) } }
        focusRequest?.let { audio.abandonAudioFocusRequest(it) }
        val nm = getSystemService(NotificationManager::class.java)
        savedFilter?.let { if (nm.isNotificationPolicyAccessGranted) runCatching { nm.setInterruptionFilter(it) } }
        wakeLock?.let { if (it.isHeld) it.release() }
        current = null
        onChange?.invoke(null)
        super.onDestroy()
    }
}
