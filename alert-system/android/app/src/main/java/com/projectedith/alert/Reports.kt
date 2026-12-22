package com.projectedith.alert

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Tells the family what this phone did with an alert. Each report is stored until the site
 * says it has it, and goes over the direct line or, failing that, an ordinary request. So a
 * report made with no internet still arrives later, dated when it happened.
 */
object Reports {
    const val RECEIVED = "received"
    const val RINGING = "ringing"
    const val DISMISSED = "dismissed"
    const val REPLIED = "replied"
    const val PROBLEM = "problem"

    private const val TAG = "Reports"
    private val RETRY_MS = longArrayOf(3_000, 8_000, 20_000, 60_000, 180_000)
    private val main = Handler(Looper.getMainLooper())
    private var tries = 0

    fun add(ctx: Context, alert: Alert, state: String, reply: String? = null, problem: String? = null) {
        if (alert.id.isEmpty()) return // the app's own "try it" button
        val report = JSONObject()
            .put("eid", UUID.randomUUID().toString()).put("alert", alert.id).put("attempt", alert.attempt)
            .put("state", state).put("at", System.currentTimeMillis())
        reply?.let { report.put("reply", it) }
        problem?.let { report.put("problem", it) }
        change(ctx) { it + report }
        tries = 0
        flush(ctx)
    }

    @Synchronized
    private fun change(ctx: Context, how: (List<JSONObject>) -> List<JSONObject>) {
        Prefs.setReports(ctx, JSONArray(how(waiting(ctx)).takeLast(60)).toString())
    }

    private fun waiting(ctx: Context): List<JSONObject> {
        val all = runCatching { JSONArray(Prefs.reports(ctx)) }.getOrDefault(JSONArray())
        return (0 until all.length()).map { all.getJSONObject(it) }
    }

    fun delivered(ctx: Context, ids: Collection<String>) = change(ctx) { all -> all.filter { it.optString("eid") !in ids } }

    /** The site wants how long ago, not when: phone clocks are often wrong. */
    private fun outgoing(reports: List<JSONObject>): JSONObject {
        val now = System.currentTimeMillis()
        return JSONObject().put("events", JSONArray(reports.map { r ->
            JSONObject(r.toString()).apply { put("ago", maxOf(0, now - optLong("at"))); remove("at") }
        }))
    }

    fun flush(ctx: Context) {
        val app = ctx.applicationContext
        val key = Prefs.key(app) ?: return
        val reports = waiting(app)
        if (reports.isEmpty()) return
        val message = outgoing(reports)
        if (ListenerService.say(message.toString())) {
            // The site answers with an "ack". If it doesn't, that line may be dead: go round it.
            main.postDelayed({ if (waiting(app).any { w -> reports.any { it.optString("eid") == w.optString("eid") } }) post(app, key) }, 2500)
        } else {
            post(app, key)
        }
    }

    private fun post(ctx: Context, key: String) {
        thread(name = "edith-reports") {
            val reports = waiting(ctx)
            if (reports.isEmpty()) return@thread
            try {
                Server.call("POST", "/phone/events", key, outgoing(reports))
                delivered(ctx, reports.map { it.optString("eid") })
                tries = 0
            } catch (e: Server.Refused) {
                Log.w(TAG, "reports refused", e)
                // Removed from the family, or malformed: repeating won't help.
                if (e.status in 400..499 && e.status != 429) delivered(ctx, reports.map { it.optString("eid") })
            } catch (e: Exception) {
                Log.w(TAG, "couldn't send reports yet", e)
                // The listener also tries again whenever its line comes back.
                RETRY_MS.getOrNull(tries++)?.let { wait -> main.postDelayed({ flush(ctx) }, wait) }
            }
        }
    }
}
