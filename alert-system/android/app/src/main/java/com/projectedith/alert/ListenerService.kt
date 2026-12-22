package com.projectedith.alert

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Route 1, the direct line. An always-on foreground service that
 *  1. keeps phones with aggressive power managers (ZTE, Xiaomi, ...) from freezing the
 *     app, since Google drops pushes for a frozen app instead of queueing them, and
 *  2. holds a WebSocket to the site. The site pings it every 30 s, so Wi-Fi extenders that
 *     silently cut "idle" connections (which breaks Google push) never see it as idle.
 */
class ListenerService : Service() {

    companion object {
        private const val CHANNEL_ID = "edith_listening"
        private const val NOTIFICATION_ID = 2
        private const val TAG = "ListenerService"
        private const val SILENCE_LIMIT_MS = 75_000L // the site pings every 30 s
        private const val WATCHDOG_MS = 30_000L
        private const val CHECK_WHILE_ASLEEP_MS = 10 * 60_000L
        private const val REMOVED_RETRY_MS = 15 * 60_000L
        private const val PINGS_PER_ANSWER = 4
        private const val EXTRA_RESTART = "restart"

        @Volatile
        private var running: ListenerService? = null

        fun start(ctx: Context) = launch(ctx, false)

        /** Drops the current line and makes a new one, for a new key. */
        fun restart(ctx: Context) = launch(ctx, true)

        private fun launch(ctx: Context, restart: Boolean) {
            if (Prefs.key(ctx) == null) return
            try {
                ctx.startForegroundService(Intent(ctx, ListenerService::class.java).putExtra(EXTRA_RESTART, restart))
            } catch (e: Exception) {
                Log.w(TAG, "could not start listener", e)
            }
        }

        fun stop(ctx: Context) {
            ctx.stopService(Intent(ctx, ListenerService::class.java))
        }

        /** Sends over the direct line. False if there isn't one. */
        fun say(text: String): Boolean = running?.takeIf { it.open }?.socket?.send(text) ?: false
    }

    private val handler = Handler(Looper.getMainLooper())
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    @Volatile private var socket: WebSocket? = null
    @Volatile private var open = false
    @Volatile private var lastHeard = 0L
    private var attempts = 0
    private var pings = 0
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    private val reconnect = Runnable { connect() }
    private val watchdog = object : Runnable {
        override fun run() {
            checkLine()
            Updater.maybeCheck(this@ListenerService) // no-op unless 6 h have passed
            handler.postDelayed(this, WATCHDOG_MS)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        running = this
        Sounds.prepare(this)
        val cm = getSystemService(ConnectivityManager::class.java)
        networkCallback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                // New Wi-Fi or mobile network: the old connection is dead, reconnect now.
                handler.post { connect() }
            }
        }.also { runCatching { cm.registerDefaultNetworkCallback(it) } }
        handler.postDelayed(watchdog, WATCHDOG_MS)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            val notification = notification()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (e: Exception) {
            Log.w(TAG, "startForeground refused", e)
            stopSelf()
            return START_NOT_STICKY
        }
        if (Prefs.key(this) == null) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (socket == null || intent?.getBooleanExtra(EXTRA_RESTART, false) == true) connect() else checkLine()
        checkAgainWhileAsleep()
        return START_STICKY
    }

    private fun notification(): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, getString(R.string.channel_ready), NotificationManager.IMPORTANCE_MIN).apply {
                description = getString(R.string.channel_ready_about)
                setShowBadge(false)
            },
        )
        val open = PendingIntent.getActivity(this, 20, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_alert)
            .setContentTitle(getString(if (Prefs.removed(this)) R.string.removed_title else R.string.ready_title))
            .setContentText(getString(if (Prefs.removed(this)) R.string.removed_text else R.string.ready_text))
            .setOngoing(true)
            .setContentIntent(open)
            .build()
    }

    /** A line can die without either end noticing. The missing pings give it away. */
    private fun checkLine() {
        val silentFor = SystemClock.elapsedRealtime() - lastHeard
        // Also covers a connection attempt that never got an answer.
        if (socket != null && silentFor > SILENCE_LIMIT_MS) {
            Log.i(TAG, "no ping for ${silentFor / 1000}s, reconnecting")
            connect()
        }
    }

    // The watchdog's timer stops while the phone is in deep sleep. This one doesn't.
    private fun checkAgainWhileAsleep() {
        val again = PendingIntent.getBroadcast(
            this, 40, Intent(this, WakeReceiver::class.java).setAction(WakeReceiver.ACTION_CHECK), PendingIntent.FLAG_IMMUTABLE,
        )
        runCatching {
            getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(
                AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + CHECK_WHILE_ASLEEP_MS, again,
            )
        }
    }

    private fun connect() {
        handler.removeCallbacks(reconnect)
        socket?.cancel()
        socket = null
        open = false
        val key = Prefs.key(this) ?: return stopSelf()
        Prefs.directStatus = "connecting"
        lastHeard = SystemClock.elapsedRealtime()
        val request = Server.request("/phone/listen", key).build()
        socket = client.newWebSocket(request, Line())
    }

    private fun retryLater(delay: Long = minOf(30_000L, 1_000L shl minOf(attempts, 5))) {
        attempts++
        handler.removeCallbacks(reconnect)
        handler.postDelayed(reconnect, delay)
    }

    private inner class Line : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
            if (webSocket !== socket) return
            attempts = 0
            lastHeard = SystemClock.elapsedRealtime()
            open = true
            Prefs.directStatus = "connected"
            setRemoved(false)
            webSocket.send("hi")
            Reports.flush(this@ListenerService)
        }

        override fun onMessage(webSocket: WebSocket, text: String) {
            if (webSocket !== socket) return
            lastHeard = SystemClock.elapsedRealtime()
            when (text) {
                // Answering now and then lets the site tell a live line from a dead one.
                "ping" -> if (++pings % PINGS_PER_ANSWER == 0) webSocket.send("hi")
                "ok" -> Unit
                else -> try {
                    val json = JSONObject(text)
                    if (json.optString("type") == "ack") {
                        val ids = json.optJSONArray("ids")
                        Reports.delivered(this@ListenerService, (0 until (ids?.length() ?: 0)).map { ids!!.getString(it) })
                    } else {
                        AlertHandler.handle(this@ListenerService, json.keys().asSequence().associateWith { json.optString(it) }, "direct line")
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "bad message", e)
                }
            }
        }

        // The site is hanging up, for example because this phone was removed.
        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(1000, null)
            dropped(webSocket, "closed ($code)")
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) = dropped(webSocket, "closed ($code)")

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            // Only this exact answer means "removed"; anything else may be a passing fault.
            if (response?.code == 410) dropped(webSocket, "removed", removed = true)
            else dropped(webSocket, response?.let { "error ${it.code}" } ?: t.javaClass.simpleName)
        }

        private fun dropped(webSocket: WebSocket, why: String, removed: Boolean = false) {
            handler.post {
                if (webSocket !== socket) return@post
                socket = null
                open = false
                Prefs.directStatus = why
                if (removed) {
                    setRemoved(true)
                    retryLater(REMOVED_RETRY_MS)
                } else {
                    retryLater()
                }
            }
        }

        private fun setRemoved(removed: Boolean) {
            if (Prefs.removed(this@ListenerService) == removed) return
            Prefs.setRemoved(this@ListenerService, removed)
            getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification())
        }
    }

    override fun onDestroy() {
        running = null
        handler.removeCallbacksAndMessages(null)
        networkCallback?.let { cb -> runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(cb) } }
        socket?.close(1000, "bye")
        socket = null
        open = false
        Prefs.directStatus = "off"
        super.onDestroy()
    }
}

/** Brings the listener back after a reboot or an app update, and checks on it during sleep. */
class WakeReceiver : BroadcastReceiver() {
    companion object {
        const val ACTION_CHECK = "com.projectedith.alert.CHECK"
    }

    override fun onReceive(context: Context, intent: Intent) = ListenerService.start(context)
}
