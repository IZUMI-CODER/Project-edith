package com.projectedith.alert

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Looper
import android.view.KeyEvent
import android.view.View
import android.widget.Button
import android.widget.TextView
import org.robolectric.RuntimeEnvironment
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ServiceController
import org.robolectric.annotation.Config
import java.time.Duration
import java.util.concurrent.CopyOnWriteArrayList

/** The receiving side end to end: a message comes in, the phone rings, and the family is told. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class ReceiverTest {
    private val ctx: Context = RuntimeEnvironment.getApplication()
    private val audio = ctx.getSystemService(AudioManager::class.java)
    private val site = MockWebServer()
    private val told = CopyOnWriteArrayList<JSONObject>()
    private var siteDown = false
    private var alarm: ServiceController<AlarmService>? = null

    @Before
    fun setUp() {
        listOf("chime", "beeps", "siren", "test").forEach { Sounds.samples(it) }
        site.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                if (siteDown) return MockResponse().setResponseCode(503)
                if (request.path == "/api/v1/phone/events") {
                    val events = JSONObject(request.body.readUtf8()).getJSONArray("events")
                    repeat(events.length()) { told += events.getJSONObject(it) }
                }
                return MockResponse().setBody("{}")
            }
        }
        site.start()
        Server.base = site.url("/").toString().trimEnd('/')
        Prefs.connect(ctx, "FAMILY0000.PHONE.secret", "Kitchen", "Rashid")
    }

    @After
    fun tearDown() {
        alarm?.let { runCatching { it.destroy() } }
        site.shutdown()
    }

    private fun message(kind: String = "call", id: String = "a1", attempt: Int = 1, type: String = "alert") = mapOf(
        "v" to "2", "type" to type, "id" to id, "attempt" to "$attempt", "kind" to kind, "message" to "Come up",
        "sender" to "Huda", "sent_at" to "${System.currentTimeMillis()}",
    )

    /** Delivers a message, then runs the alarm service if the app asked Android for it. */
    private fun arrive(data: Map<String, String>, via: String = "direct line"): Boolean {
        AlertHandler.handle(ctx, data, via)
        val asked = shadowOf(ctx as android.app.Application).nextStartedService ?: return false
        command(asked)
        return true
    }

    private fun command(intent: Intent) {
        val service = alarm ?: Robolectric.buildService(AlarmService::class.java, intent).create().also { alarm = it }
        service.withIntent(intent).startCommand(0, 1)
    }

    private fun pass(ms: Long) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))

    private fun waitFor(check: () -> Boolean) {
        val end = System.currentTimeMillis() + 5000
        while (!check() && System.currentTimeMillis() < end) Thread.sleep(20)
        Thread.sleep(50)
    }

    private fun states(id: String = "a1"): List<String> {
        val end = System.currentTimeMillis() + 3000
        var before = -1
        while (System.currentTimeMillis() < end && before != told.size) { before = told.size; Thread.sleep(150) }
        return told.filter { it.getString("alert") == id }.map { it.optString("reply").ifEmpty { it.getString("state") } }.distinct()
    }

    @Test
    fun ringsOnceForBothRoutes() {
        assertTrue(arrive(message(), "direct line"))
        assertFalse("the second copy must not ring again", arrive(message(), "Google"))
        assertEquals(Kind.CALL, AlarmService.current?.kind)
        assertEquals(audio.getStreamMaxVolume(AudioManager.STREAM_ALARM), audio.getStreamVolume(AudioManager.STREAM_ALARM))
        assertTrue(states().contains("received"))
    }

    @Test
    fun aRetryRingsAgainButALateCopyOfTheFirstTryDoesNot() {
        arrive(message())
        command(AlarmService.answerIntent(ctx, null))
        assertTrue(arrive(message(attempt = 2)))
        assertFalse(arrive(message(attempt = 1), "Google"))
        assertFalse(arrive(message(attempt = 2), "Google"))
    }

    @Test
    fun stopSilencesItAndAnyCopyStillOnItsWay() {
        arrive(message(id = "a1"))
        AlertHandler.handle(ctx, message(id = "a1", type = "stop"), "direct line")
        assertFalse(arrive(message(id = "a1"), "Google"))
        AlertHandler.handle(ctx, message(id = "a2", type = "stop"), "Google")
        assertFalse("a stop that overtakes its alert still wins", arrive(message(id = "a2")))
    }

    @Test
    fun stoppingOneAlertLeavesAnotherRinging() {
        arrive(message(id = "a1"))
        AlertHandler.handle(ctx, message(id = "zz", type = "stop"), "direct line")
        assertEquals("a1", AlarmService.current?.id)
    }

    /** The simulated phone has no speaker, so this is what a phone that can't make a sound does. */
    @Test
    fun neverClaimsToRingWithoutSoundAndPassesOnTheReply() {
        arrive(message())
        pass(8000)
        val heard = states()
        assertFalse("$heard", heard.contains("ringing"))
        assertTrue("$heard", heard.contains("problem") && told.any { it.optString("problem") == "silent" })
        command(AlarmService.answerIntent(ctx, AlarmService.REPLY_COMING))
        assertTrue(states().containsAll(listOf("dismissed", "coming")))
    }

    @Test
    fun aTestNeverTalksOverARealAlert() {
        arrive(message("call", "big"))
        arrive(message("test", "small"))
        assertEquals("big", AlarmService.current?.id)
        assertTrue("the family still learns it arrived", states("small").contains("received"))
        alarm!!.destroy(); alarm = null
        arrive(message("test", "small2"))
        arrive(message("call", "big2"))
        assertEquals("a real alert takes over a test at once", "big2", AlarmService.current?.id)
    }

    @Test
    fun oldAndUnknownKindsRingAsARealAlert() {
        assertEquals(Kind.CALL, Kind.of("emergency"))
        assertEquals(Kind.CALL, Kind.of("whatever"))
        assertEquals(Kind.CALL, Kind.of(null))
        assertEquals(Kind.TEST, Kind.of("test"))
        arrive(message("emergency", "old"))
        assertEquals(Kind.CALL, AlarmService.current?.kind)
        alarm!!.destroy(); alarm = null
        arrive(message("zzz", "odd"))
        assertEquals(Kind.CALL, AlarmService.current?.kind)
    }

    @Test
    fun theCallNotificationHasOnlyOnWayAndATestOnlyStop() {
        fun actions(kind: Kind): List<String> {
            val alert = Alert("x", 1, kind, "Come up", "Huda", System.currentTimeMillis(), false)
            return Notifications.ringing(ctx, alert, startAlarm = false).actions.map { it.title.toString() }
        }
        assertEquals(listOf("On my way"), actions(Kind.CALL))
        assertEquals(listOf("Stop"), actions(Kind.TEST))
        val alert = Alert("x", 1, Kind.CALL, "", "Huda", 0, false)
        assertEquals("Alert, from Huda", ctx.getString(R.string.title_from, Notifications.title(ctx, alert), "Huda"))
        assertEquals("Huda needs you.", Notifications.text(ctx, alert))
    }

    @Test
    fun volumeKeysAreConsumedOnlyWhileACallRings() {
        val keys = listOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_MUTE)
        val alert = Alert("v1", 1, Kind.CALL, "Come up", "Huda", System.currentTimeMillis(), false)
        val screen = Robolectric.buildActivity(AlertActivity::class.java, AlertActivity.intent(ctx, alert, false)).setup().get()
        keys.forEach { assertFalse("nothing rings: $it", screen.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, it))) }
        arrive(message("call", "v1"))
        keys.forEach { assertTrue("a call rings: $it", screen.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, it))) }
    }

    @Test
    fun theVolumeCannotGoBelowTheMinimum() {
        Prefs.setVolume(ctx, 5)
        assertEquals(40, Prefs.volume(ctx))
        ctx.getSharedPreferences("edith", Context.MODE_PRIVATE).edit().putInt("volume", 10).commit()
        assertEquals(40, Prefs.volume(ctx))
        Prefs.setVolume(ctx, 70)
        assertEquals(70, Prefs.volume(ctx))
        assertEquals(Sounds.gain(40), Sounds.gain(0), 0f)
    }

    /** Woken from nothing by Google: the alarm is up at once and the sound follows when it's made. */
    @Test
    fun theAlarmDoesntWaitForItsSound() {
        Sounds.forget()
        arrive(message("call"))
        assertEquals("a1", AlarmService.current?.id)
        waitFor { Sounds.isReady("chime") }
        assertTrue("made in the background", Sounds.isReady("chime"))
        pass(8000)
        assertTrue("${states()}", states().contains("problem")) // tried, and was honest about the missing speaker
    }

    @Test
    fun nobodyAnsweringIsReported() {
        arrive(message("call"))
        pass(Kind.CALL.ringMs + 1000)
        assertTrue(told.any { it.optString("problem") == "no_answer" } || states().contains("problem"))
        val nm = ctx.getSystemService(NotificationManager::class.java)
        assertTrue(shadowOf(nm).allNotifications.any { shadowOf(it).contentTitle.toString().startsWith("Missed") })
    }

    @Test
    fun alarmVolumeIsPutBack() {
        audio.setStreamVolume(AudioManager.STREAM_ALARM, 2, 0)
        arrive(message())
        alarm!!.destroy(); alarm = null
        assertEquals(2, audio.getStreamVolume(AudioManager.STREAM_ALARM))
        assertNull(AlarmService.current)
    }

    @Test
    fun reportsWaitOutAnOutage() {
        siteDown = true
        arrive(message())
        Thread.sleep(400)
        assertTrue(told.isEmpty())
        siteDown = false
        Thread.sleep(200)
        Reports.flush(ctx)
        assertTrue(states().contains("received"))
        assertEquals("[]", Prefs.reports(ctx))
        assertTrue("dated by how long ago, not by this phone's clock", told[0].has("ago") && !told[0].has("at"))
    }

    @Test
    fun theTwoScreensCannotBeConfused() {
        fun screen(kind: Kind): AlertActivity {
            val alert = Alert("", 1, kind, "Come up", "Huda", System.currentTimeMillis(), false)
            return Robolectric.buildActivity(AlertActivity::class.java, AlertActivity.intent(ctx, alert, false)).setup().get()
        }
        fun words(v: View): String = when (v) {
            is TextView -> v.text.toString()
            is android.view.ViewGroup -> (0 until v.childCount).joinToString("|") { words(v.getChildAt(it)) }
            else -> ""
        }
        val callScreen = screen(Kind.CALL)
        val call = words(callScreen.window.decorView)
        val test = words(screen(Kind.TEST).window.decorView)
        assertEquals("Huda", callScreen.findViewById<TextView>(R.id.sender).text.toString())
        assertEquals("Come up", callScreen.findViewById<TextView>(R.id.message).text.toString())
        assertTrue(call, call.contains("On my way"))
        assertFalse(call, call.contains("Stop") || call.contains("I’m OK") || call.contains("mergency"))
        assertTrue(test, test.contains("Test") && test.contains("Nobody needs help") && test.contains("Stop") && !test.contains("On my way"))
    }

    @Test
    fun codesForgiveTypingButNotGuesswork() {
        assertEquals("K7QM4X2P", Pairing.clean(" k7qm-4x2p "))
        assertEquals("01110000", Pairing.clean("oIl1-0000"))
        assertNull(Pairing.clean("K7QM-4X2"))
        assertNull(Pairing.clean("K7QM-4X2U"))
        assertTrue(Pairing.looksOld("9Q87-5BDV-D95Q-8MSM"))
    }

    @Test
    fun mainScreenOpensInBothStates() {
        val connected = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals(View.VISIBLE, connected.findViewById<View>(R.id.connectedSection).visibility)
        assertTrue(connected.findViewById<TextView>(R.id.who).text.contains("Kitchen"))
        Prefs.disconnect(ctx)
        val fresh = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals(View.VISIBLE, fresh.findViewById<View>(R.id.connectSection).visibility)
        assertNotNull(fresh.findViewById<Button>(R.id.connect))
    }

    @Test
    @Config(qualifiers = "ar-rSA")
    fun arabicIsRightToLeftAndTranslated() {
        val main = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals(View.LAYOUT_DIRECTION_RTL, main.resources.configuration.layoutDirection)
        assertEquals("تنبيه", main.getString(R.string.alert_title))
    }
}
