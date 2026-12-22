package com.projectedith.alert

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.util.AttributeSet
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import java.util.Date

/** The full screen shown while an alert rings, over the lock screen. */
class AlertActivity : Activity() {

    companion object {
        private const val EXTRA_START_ALARM = "start_alarm"

        fun intent(ctx: Context, alert: Alert, startAlarm: Boolean): Intent =
            alert.putInto(Intent(ctx, AlertActivity::class.java))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra(EXTRA_START_ALARM, startAlarm)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        AlarmService.onChange = { alert -> runOnUiThread { if (alert == null) finish() else show(alert) } }
        handle(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handle(intent)
    }

    private fun handle(intent: Intent) {
        val alert = Alert.from(intent) ?: return finish()
        if (intent.getBooleanExtra(EXTRA_START_ALARM, false)) {
            // The service couldn't start from the background, but it can now we're on screen.
            intent.removeExtra(EXTRA_START_ALARM)
            if (AlarmService.current == null) AlarmService.start(this, alert)
        }
        show(AlarmService.current ?: alert)
    }

    private fun show(alert: Alert) {
        // Three different layouts, not one in three colors, so they can't be mistaken.
        setContentView(
            when (alert.kind) {
                Kind.EMERGENCY -> R.layout.alert_emergency
                Kind.CALL -> R.layout.alert_call
                Kind.TEST -> R.layout.alert_test
            },
        )
        val edge = getColor(Notifications.colorFor(alert.kind))
        window.statusBarColor = edge
        window.navigationBarColor = edge
        findViewById<TextView>(R.id.message).text = Notifications.text(this, alert)
        val time = DateFormat.getTimeFormat(this).format(Date(alert.sentAt))
        findViewById<TextView>(R.id.details).text =
            if (alert.sender.isBlank()) time else getString(R.string.from_at, alert.sender, time)

        findViewById<Button>(R.id.coming)?.setOnClickListener { answer(alert, AlarmService.REPLY_COMING) }
        findViewById<Button>(R.id.ok)?.setOnClickListener { answer(alert, AlarmService.REPLY_OK) }
        findViewById<Button>(R.id.stop).setOnClickListener { answer(alert, null) }
        findViewById<Button>(R.id.replay)?.setOnClickListener { AlarmService.replayVoice(this) }
        showReplay()
    }

    private fun answer(alert: Alert, reply: String?) {
        AlarmService.answer(this, reply)
        if (reply != null && alert.sender.isNotBlank()) {
            val said = getString(if (reply == AlarmService.REPLY_OK) R.string.im_ok else R.string.on_my_way)
            Toast.makeText(this, getString(R.string.told, alert.sender, said), Toast.LENGTH_LONG).show()
        }
        finish()
    }

    private fun showReplay() {
        findViewById<Button>(R.id.replay)?.visibility = if (AlarmService.voiceReady) View.VISIBLE else View.GONE
    }

    private val voiceCheck = object : Runnable {
        override fun run() {
            showReplay()
            window.decorView.postDelayed(this, 1000)
        }
    }

    override fun onResume() {
        super.onResume()
        window.decorView.post(voiceCheck)
    }

    override fun onPause() {
        window.decorView.removeCallbacks(voiceCheck)
        super.onPause()
    }

    // Back would hide the screen while the alarm keeps sounding, with no way to stop it in sight.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (AlarmService.current == null) finish()
    }

    override fun onDestroy() {
        AlarmService.onChange = null
        super.onDestroy()
    }
}

/** The slanted black and yellow band that marks a test. */
class StripesView(context: Context, attrs: AttributeSet?) : View(context, attrs) {
    private val dark = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = context.getColor(R.color.test_ink) }
    private val stripe = Path()

    override fun onDraw(canvas: Canvas) {
        canvas.drawColor(context.getColor(R.color.test))
        val h = height.toFloat()
        var x = -h
        while (x < width + h) {
            stripe.rewind()
            stripe.moveTo(x, h)
            stripe.lineTo(x + h, 0f)
            stripe.lineTo(x + h * 1.7f, 0f)
            stripe.lineTo(x + h * 0.7f, h)
            stripe.close()
            canvas.drawPath(stripe, dark)
            x += h * 1.4f
        }
    }
}
