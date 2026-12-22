package com.projectedith.alert

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.PowerManager
import android.util.Log
import com.google.android.gms.tasks.Tasks
import com.google.firebase.messaging.FirebaseMessaging
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Connecting this phone to a family, and telling the family how it's set up. Not for the main thread. */
object Pairing {
    private const val TAG = "Pairing"
    private const val LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

    /** Forgives lower case, spaces, dashes, and letters that look like digits. Null if it can't be a code. */
    fun clean(typed: String): String? {
        val code = typed.uppercase().filter { it in '0'..'9' || it in 'A'..'Z' }
            .replace('O', '0').replace('I', '1').replace('L', '1')
        return code.takeIf { it.length == 8 && it.all { c -> c in LETTERS } }
    }

    /** The 16-letter codes of the first app. */
    fun looksOld(typed: String): Boolean = typed.count { it.isLetterOrDigit() } == 16

    fun connect(ctx: Context, code: String) {
        val body = JSONObject().put("code", code).put("app", BuildConfig.VERSION_CODE)
            .put("health", health(ctx)).put("model", model())
        // Without Google's services the direct line still works, so don't insist.
        pushAddress()?.let { body.put("push", it) }
        val answer = Server.call("POST", "/phone/pair", null, body)
        Prefs.connect(ctx, answer.getString("key"), answer.optString("name"), answer.optString("family"))
        ListenerService.restart(ctx)
    }

    private fun pushAddress(): String? = try {
        Tasks.await(FirebaseMessaging.getInstance().token, 10, TimeUnit.SECONDS)
    } catch (e: Exception) {
        Log.w(TAG, "no push address from Google", e)
        null
    }

    /** Sent when the app opens or something changed, so the family sees what still needs doing. */
    fun hello(ctx: Context, push: String? = null) {
        val key = Prefs.key(ctx) ?: return
        val address = push ?: pushAddress()
        val body = JSONObject().put("app", BuildConfig.VERSION_CODE).put("health", health(ctx)).put("model", model())
        address?.let { body.put("push", it) }
        if (body.toString() == Prefs.lastHello(ctx) && !Prefs.removed(ctx)) return
        try {
            val answer = Server.call("POST", "/phone/hello", key, body)
            Prefs.rename(ctx, answer.optString("name"), answer.optString("family"))
            Prefs.setLastHello(ctx, body.toString())
            Prefs.setRemoved(ctx, false)
        } catch (e: Server.Refused) {
            if (e.status == 410) Prefs.setRemoved(ctx, true)
        } catch (e: Exception) {
            Log.w(TAG, "couldn't say hello", e)
        }
    }

    fun disconnect(ctx: Context) {
        val key = Prefs.key(ctx)
        Prefs.disconnect(ctx)
        ListenerService.stop(ctx)
        if (key != null) runCatching { Server.call("DELETE", "/phone", key) }
    }

    private fun model() = "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}"

    /** The settings that can stop an alarm. True means fine. */
    fun health(ctx: Context): JSONObject {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        return JSONObject()
            .put(
                "notifications",
                nm.areNotificationsEnabled() && (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                    ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED),
            )
            .put("fullscreen", Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE || nm.canUseFullScreenIntent())
            .put("dnd", nm.isNotificationPolicyAccessGranted)
            .put("battery", ctx.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(ctx.packageName))
            .put("alarms", Build.VERSION.SDK_INT < Build.VERSION_CODES.S || ctx.getSystemService(AlarmManager::class.java).canScheduleExactAlarms())
            .put("updates", ctx.packageManager.canRequestPackageInstalls())
    }
}
