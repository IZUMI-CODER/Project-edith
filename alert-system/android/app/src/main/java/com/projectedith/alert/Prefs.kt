package com.projectedith.alert

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** What this phone remembers: which family it belongs to, its sound settings, and recent alerts. */
object Prefs {
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("edith", Context.MODE_PRIVATE)

    // ---- the family this phone is connected to ----

    /** This phone's own key, given once when it was connected. */
    fun key(ctx: Context): String? = prefs(ctx).getString("key", null)

    fun phoneName(ctx: Context): String = prefs(ctx).getString("phone_name", "").orEmpty()

    fun familyName(ctx: Context): String = prefs(ctx).getString("family_name", "").orEmpty()

    fun connect(ctx: Context, key: String, phone: String, family: String) {
        prefs(ctx).edit()
            .putString("key", key).putString("phone_name", phone).putString("family_name", family)
            .remove("removed").remove("reports").apply()
    }

    fun rename(ctx: Context, phone: String, family: String) {
        if (phone.isBlank() || family.isBlank()) return
        prefs(ctx).edit().putString("phone_name", phone).putString("family_name", family).apply()
    }

    fun disconnect(ctx: Context) {
        prefs(ctx).edit().remove("key").remove("removed").remove("reports").apply()
    }

    /** The family says this phone isn't in it any more. The key is kept in case that was a mistake. */
    fun removed(ctx: Context): Boolean = prefs(ctx).getBoolean("removed", false)

    fun setRemoved(ctx: Context, removed: Boolean) {
        if (removed != removed(ctx)) prefs(ctx).edit().putBoolean("removed", removed).apply()
    }

    // ---- which alerts have been dealt with ----

    /**
     * True if this alert is new. Every alert arrives twice (direct line and Google) and may be
     * tried again by the sender, which rings again. A late copy of an earlier try doesn't.
     */
    @Synchronized
    fun isNew(ctx: Context, id: String, attempt: Int): Boolean {
        val seen = prefs(ctx).getString("seen", "").orEmpty().split(",").filter { it.contains(":") }
            .associate { it.substringBefore(":") to (it.substringAfter(":").toIntOrNull() ?: 0) }
        if (attempt <= (seen[id] ?: 0)) return false
        val kept = (listOf(id to attempt) + seen.filterKeys { it != id }.toList()).take(40)
        // commit, not apply: the two copies can land in different processes' lifetimes.
        prefs(ctx).edit().putString("seen", kept.joinToString(",") { "${it.first}:${it.second}" }).commit()
        return true
    }

    /** After a stop, no copy of that alert may ring, even one still on its way. */
    fun neverRing(ctx: Context, id: String) {
        isNew(ctx, id, Int.MAX_VALUE)
    }

    // ---- sound ----

    fun sound(ctx: Context): String = prefs(ctx).getString("sound", "chime") ?: "chime"

    fun setSound(ctx: Context, sound: String) = prefs(ctx).edit().putString("sound", sound).apply()

    /** Percent, for "come here" and tests; 50 is about 20 dB below full. */
    fun volume(ctx: Context): Int = prefs(ctx).getInt("volume", 50)

    fun setVolume(ctx: Context, percent: Int) = prefs(ctx).edit().putInt("volume", percent).apply()

    /** Percent, for emergencies. It can't be turned down to where it might be missed. */
    fun emergencyVolume(ctx: Context): Int = prefs(ctx).getInt("emergency_volume", 80).coerceIn(MIN_EMERGENCY, 100)

    fun setEmergencyVolume(ctx: Context, percent: Int) =
        prefs(ctx).edit().putInt("emergency_volume", percent.coerceIn(MIN_EMERGENCY, 100)).apply()

    const val MIN_EMERGENCY = 60

    // ---- reports waiting to be sent, see Reports ----

    fun reports(ctx: Context): String = prefs(ctx).getString("reports", "[]") ?: "[]"

    fun setReports(ctx: Context, json: String) {
        prefs(ctx).edit().putString("reports", json).commit()
    }

    // ---- the last few alerts, for finding out what went wrong ----

    @Volatile
    var directStatus: String = "off"

    fun clock(at: Long): String = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date(at))

    @Synchronized
    fun log(ctx: Context, line: String) {
        save(ctx, (listOf("${clock(System.currentTimeMillis())} $line") + history(ctx)).take(12))
    }

    /** Adds a detail to the newest line. */
    @Synchronized
    fun logMore(ctx: Context, note: String) {
        val lines = history(ctx).toMutableList()
        if (lines.isEmpty()) return
        lines[0] = lines[0] + " · " + note
        save(ctx, lines)
    }

    fun history(ctx: Context): List<String> =
        prefs(ctx).getString("history", "").orEmpty().split("\n").filter { it.isNotBlank() }

    private fun save(ctx: Context, lines: List<String>) {
        prefs(ctx).edit().putString("history", lines.joinToString("\n")).apply()
    }

    fun lastUpdateCheck(ctx: Context): Long = prefs(ctx).getLong("last_update_check", 0L)

    fun setLastUpdateCheck(ctx: Context, at: Long) = prefs(ctx).edit().putLong("last_update_check", at).apply()

    // ---- whether settings changed since the family last heard ----

    fun lastHello(ctx: Context): String = prefs(ctx).getString("last_hello", "").orEmpty()

    fun setLastHello(ctx: Context, hello: String) = prefs(ctx).edit().putString("last_hello", hello).apply()
}
