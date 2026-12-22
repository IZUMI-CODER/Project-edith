package com.projectedith.alert

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.graphics.drawable.Icon

object Notifications {
    const val ALARM_ID = 1
    private const val INFO_ID = 4
    private const val EMERGENCY = "edith_alarm"
    private const val CALL = "edith_call"
    private const val INFO = "edith_info"

    private fun prepare(ctx: Context, nm: NotificationManager) {
        // AlarmService makes the sound itself, on the alarm stream.
        fun loud(id: String, name: Int) = NotificationChannel(id, ctx.getString(name), NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(null, null)
            enableVibration(false)
            setBypassDnd(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(loud(EMERGENCY, R.string.channel_emergency))
        nm.createNotificationChannel(loud(CALL, R.string.channel_call))
        nm.createNotificationChannel(NotificationChannel(INFO, ctx.getString(R.string.channel_info), NotificationManager.IMPORTANCE_DEFAULT))
    }

    fun title(ctx: Context, alert: Alert): String = ctx.getString(
        when (alert.kind) {
            Kind.EMERGENCY -> R.string.emergency
            Kind.CALL -> R.string.come_here
            Kind.TEST -> R.string.test_title
        },
    )

    /** The sender's words, or what the level means if they wrote nothing. */
    fun text(ctx: Context, alert: Alert): String = alert.message.ifBlank {
        when (alert.kind) {
            Kind.EMERGENCY -> ctx.getString(R.string.emergency_text)
            Kind.CALL -> if (alert.sender.isBlank()) ctx.getString(R.string.come_here_text) else ctx.getString(R.string.wants_you, alert.sender)
            Kind.TEST -> ctx.getString(R.string.test_text)
        }
    }

    /**
     * With [startAlarm] the alert screen starts the sound itself: the way round when Android
     * won't let the alarm service start from the background.
     */
    fun ringing(ctx: Context, alert: Alert, startAlarm: Boolean): Notification {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        prepare(ctx, nm)
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val open = PendingIntent.getActivity(ctx, if (startAlarm) 2 else 1, AlertActivity.intent(ctx, alert, startAlarm), flags)
        val builder = Notification.Builder(ctx, if (alert.kind == Kind.EMERGENCY) EMERGENCY else CALL)
            .setSmallIcon(R.drawable.ic_alert)
            .setColor(ctx.getColor(colorFor(alert.kind)))
            .setContentTitle(if (alert.sender.isBlank()) title(ctx, alert) else ctx.getString(R.string.title_from, title(ctx, alert), alert.sender))
            .setContentText(text(ctx, alert))
            .setStyle(Notification.BigTextStyle().bigText(text(ctx, alert)))
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(open)
            .setFullScreenIntent(open, true)
        if (!startAlarm) {
            fun action(code: Int, label: Int, reply: String?) = Notification.Action.Builder(
                Icon.createWithResource(ctx, R.drawable.ic_alert), ctx.getString(label),
                PendingIntent.getService(ctx, code, AlarmService.answerIntent(ctx, reply), flags),
            ).build()
            if (alert.kind != Kind.TEST) {
                builder.addAction(action(31, R.string.on_my_way, AlarmService.REPLY_COMING))
                builder.addAction(action(32, R.string.im_ok, AlarmService.REPLY_OK))
            }
            builder.addAction(action(33, R.string.stop_sound, null))
        }
        return builder.build()
    }

    fun colorFor(kind: Kind) = when (kind) {
        Kind.EMERGENCY -> R.color.emergency
        Kind.CALL -> R.color.call
        Kind.TEST -> R.color.test
    }

    fun showFallback(ctx: Context, alert: Alert) {
        ctx.getSystemService(NotificationManager::class.java).notify(ALARM_ID, ringing(ctx, alert, startAlarm = true))
    }

    /** It rang and nobody came, or it arrived while something more serious was ringing. */
    fun showMissed(ctx: Context, alert: Alert) = info(ctx, ctx.getString(R.string.missed, title(ctx, alert)), text(ctx, alert), alert.sentAt)

    fun showStopped(ctx: Context, alert: Alert, by: String) =
        info(ctx, ctx.getString(R.string.stopped_by, by.ifBlank { alert.sender }), title(ctx, alert), alert.sentAt)

    private fun info(ctx: Context, title: String, text: String, at: Long) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        prepare(ctx, nm)
        nm.notify(
            INFO_ID,
            Notification.Builder(ctx, INFO).setSmallIcon(R.drawable.ic_alert).setContentTitle(title).setContentText(text)
                .setStyle(Notification.BigTextStyle().bigText(text)).setWhen(at).setShowWhen(true).setAutoCancel(true).build(),
        )
    }
}
