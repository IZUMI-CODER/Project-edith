package com.projectedith.alert

import android.content.Context

/** The one place that acts on a message, whichever route it came by. */
object AlertHandler {

    @Synchronized
    fun handle(ctx: Context, data: Map<String, String>, via: String) {
        when (data["type"]) {
            "alert" -> ring(ctx, Alert.from(data), via)
            "stop" -> stop(ctx, data["id"].orEmpty(), data["sender"].orEmpty(), via)
            else -> Prefs.log(ctx, "ignored \"${data["type"]}\" via $via")
        }
    }

    private fun ring(ctx: Context, alert: Alert, via: String) {
        // The phone's clock and the server's can disagree by a little.
        val seconds = maxOf(0, (System.currentTimeMillis() - alert.sentAt) / 1000)
        if (alert.id.isEmpty() || !Prefs.isNew(ctx, alert.id, alert.attempt)) {
            return Prefs.logMore(ctx, "also via $via")
        }
        Prefs.log(ctx, "${alert.kind.key} via $via, ${seconds}s after sending")
        Reports.add(ctx, alert, Reports.RECEIVED)
        AlarmService.start(ctx, alert)
    }

    private fun stop(ctx: Context, id: String, by: String, via: String) {
        Prefs.neverRing(ctx, id)
        val ringing = AlarmService.current
        if (ringing?.id == id) {
            Prefs.log(ctx, "stopped by sender via $via")
            AlarmService.stop(ctx)
            Notifications.showStopped(ctx, ringing, by)
        }
    }
}
