package com.projectedith.alert

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.SeekBar
import android.widget.TextView
import kotlin.concurrent.thread

/** Connecting to a family, the settings that let an alarm through, and how it sounds. */
class MainActivity : Activity() {

    /** One setting that can stop an alarm: what it is, why it matters, and where to change it. */
    private class Check(val key: String, val title: Int, val why: Int, val fix: () -> Unit)

    private val checks by lazy {
        listOf(
            Check("notifications", R.string.check_notifications, R.string.check_notifications_why) { askForNotifications() },
            Check("battery", R.string.check_battery, R.string.check_battery_why) { askForBattery() },
            Check("fullscreen", R.string.check_fullscreen, R.string.check_fullscreen_why) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) open(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
            },
            Check("dnd", R.string.check_dnd, R.string.check_dnd_why) {
                open(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS, withApp = false)
            },
            Check("alarms", R.string.check_alarms, R.string.check_alarms_why) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) open(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
            },
            Check("updates", R.string.check_updates, R.string.check_updates_why) { open(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES) },
        )
    }

    private val handler = Handler(Looper.getMainLooper())
    private val ticker = object : Runnable {
        override fun run() {
            showStatus()
            handler.postDelayed(this, 2000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        val code = findViewById<EditText>(R.id.code)
        code.setOnEditorActionListener { _, action, _ ->
            (action == EditorInfo.IME_ACTION_DONE).also { if (it) connect(code.text.toString()) }
        }
        button(R.id.connect) { connect(code.text.toString()) }
        button(R.id.disconnect) { confirmDisconnect() }
        button(R.id.reconnect) { confirmDisconnect() }
        button(R.id.tryCall) { AlarmService.start(this, Alert.sample(Kind.CALL)) }
        button(R.id.tryEmergency) { AlarmService.start(this, Alert.sample(Kind.EMERGENCY)) }
        button(R.id.checkUpdate) { Updater.maybeCheck(this, force = true) }
        button(R.id.showDetails) {
            findViewById<View>(R.id.details).apply { visibility = if (visibility == View.VISIBLE) View.GONE else View.VISIBLE }
        }
        setUpSound()
        codeFrom(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        codeFrom(intent)
    }

    override fun onResume() {
        super.onResume()
        refresh()
        Updater.maybeCheck(this)
        handler.post(ticker)
        thread(name = "edith-hello") {
            Pairing.hello(applicationContext)
            runOnUiThread { if (!isDestroyed) refresh() }
        }
    }

    override fun onPause() {
        handler.removeCallbacks(ticker)
        super.onPause()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        // After two refusals Android stops asking, so take them to the switch itself.
        if (Pairing.health(this).optBoolean("notifications").not() && !shouldShowRequestPermissionRationale(permissions.firstOrNull().orEmpty())) {
            openNotificationSettings()
        }
        refresh()
    }

    // ---- connecting ----

    /** The site's "Connect this phone" button opens edithalert://pair/CODE. */
    private fun codeFrom(intent: Intent) {
        val code = intent.data?.takeIf { it.scheme == "edithalert" }?.lastPathSegment ?: return
        intent.data = null
        findViewById<EditText>(R.id.code).setText(code)
        if (Prefs.key(this) == null || Prefs.removed(this)) return connect(code)
        // Someone else's link mustn't be able to quietly move this phone to another family.
        AlertDialog.Builder(this)
            .setMessage(getString(R.string.move_question, Prefs.familyName(this)))
            .setPositiveButton(R.string.move) { _, _ -> connect(code) }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun connect(typed: String) {
        val code = Pairing.clean(typed)
            ?: return say(if (Pairing.looksOld(typed)) R.string.code_old else R.string.code_wrong_length)
        say(R.string.connecting)
        findViewById<Button>(R.id.connect).isEnabled = false
        thread(name = "edith-pair") {
            val problem = try {
                Pairing.connect(applicationContext, code)
                null
            } catch (e: Server.Refused) {
                if (e.status == 429) R.string.code_too_many else if (e.status == 410) R.string.code_used else R.string.site_trouble
            } catch (e: Exception) {
                R.string.no_internet
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                findViewById<Button>(R.id.connect).isEnabled = true
                if (problem != null) say(problem) else {
                    say(null)
                    findViewById<EditText>(R.id.code).text.clear()
                    refresh()
                }
            }
        }
    }

    private fun say(text: Int?) {
        findViewById<TextView>(R.id.connectStatus).apply {
            visibility = if (text == null) View.GONE else View.VISIBLE
            this.text = text?.let { getString(it) }
        }
    }

    private fun confirmDisconnect() {
        AlertDialog.Builder(this)
            .setMessage(getString(R.string.disconnect_question, Prefs.familyName(this)))
            .setPositiveButton(R.string.disconnect) { _, _ ->
                thread(name = "edith-leave") {
                    Pairing.disconnect(applicationContext)
                    runOnUiThread { if (!isDestroyed) refresh() }
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    // ---- what's on screen ----

    private fun refresh() {
        val connected = Prefs.key(this) != null
        val removed = Prefs.removed(this)
        if (connected) ListenerService.start(this)
        visible(R.id.connectSection, !connected)
        visible(R.id.connectedSection, connected)
        visible(R.id.removedSection, connected && removed)
        visible(R.id.checksSection, !removed)
        showChecks()
        showStatus()
    }

    private fun showChecks() {
        val health = Pairing.health(this)
        val list = findViewById<ViewGroup>(R.id.checks)
        list.removeAllViews()
        for (check in checks) {
            val done = health.optBoolean(check.key)
            // This one is nearly always on already; only mention it when it isn't.
            if (check.key == "alarms" && done) continue
            addCheck(list, getString(check.title), getString(check.why), done, check.fix)
        }
        // These makers have an extra switch that no app can read, so it can't be ticked off.
        if (Build.MANUFACTURER.lowercase() in setOf("zte", "xiaomi", "redmi", "oppo", "vivo", "realme", "huawei", "honor", "oneplus", "tecno", "infinix")) {
            addCheck(list, getString(R.string.check_autostart), getString(R.string.check_autostart_why, Build.MANUFACTURER), null) {
                open(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            }
        }
    }

    private fun addCheck(list: ViewGroup, title: String, why: String, done: Boolean?, fix: () -> Unit) {
        val row = layoutInflater.inflate(R.layout.row_check, list, false)
        row.findViewById<TextView>(R.id.title).text = title
        row.findViewById<TextView>(R.id.why).apply { text = why; visibility = if (done == true) View.GONE else View.VISIBLE }
        row.findViewById<View>(R.id.done).visibility = if (done == true) View.VISIBLE else View.GONE
        row.findViewById<Button>(R.id.fix).apply {
            visibility = if (done == true) View.GONE else View.VISIBLE
            text = getString(if (done == null) R.string.open_settings else R.string.fix)
            contentDescription = "$text: $title"
            setOnClickListener { fix() }
        }
        list.addView(row)
    }

    private fun showStatus() {
        if (Prefs.key(this) != null) {
            val health = Pairing.health(this)
            val left = checks.count { !health.optBoolean(it.key) && it.key != "updates" }
            val removed = Prefs.removed(this)
            findViewById<TextView>(R.id.status).apply {
                text = when {
                    removed -> getString(R.string.removed_title)
                    left > 0 -> resources.getQuantityString(R.plurals.things_to_fix, left, left)
                    else -> getString(R.string.status_ready)
                }
                setBackgroundColor(getColor(if (removed || left > 0) R.color.attention else R.color.ready))
            }
            findViewById<TextView>(R.id.who).text = getString(R.string.who, Prefs.phoneName(this), Prefs.familyName(this))
            findViewById<TextView>(R.id.line).text =
                getString(if (Prefs.directStatus == "connected") R.string.line_connected else R.string.line_connecting)
        }
        findViewById<TextView>(R.id.version).text = listOfNotNull(
            getString(R.string.version, BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE), Updater.status.ifBlank { null },
        ).joinToString("\n")
        findViewById<TextView>(R.id.log).text =
            (listOf("line: ${Prefs.directStatus}") + Prefs.history(this)).joinToString("\n")
    }

    private fun setUpSound() {
        val group = findViewById<RadioGroup>(R.id.soundGroup)
        Sounds.CHOICES.forEachIndexed { i, (key, title) ->
            group.addView(RadioButton(this).apply {
                id = 1000 + i
                setText(title)
                textSize = 18f
                minHeight = (48 * resources.displayMetrics.density).toInt()
                isChecked = key == Prefs.sound(this@MainActivity)
            })
        }
        group.setOnCheckedChangeListener { _, checked ->
            Sounds.CHOICES.getOrNull(checked - 1000)?.let { Prefs.setSound(this, it.first); Sounds.prepare(this) }
        }
        slider(R.id.callVolume, Prefs.volume(this)) { Prefs.setVolume(this, it) }
        slider(R.id.emergencyVolume, Prefs.emergencyVolume(this)) { Prefs.setEmergencyVolume(this, it) }
    }

    private fun slider(id: Int, value: Int, save: (Int) -> Unit) {
        findViewById<SeekBar>(id).apply {
            progress = value
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(bar: SeekBar, now: Int, fromUser: Boolean) {
                    if (fromUser) save(now)
                }
                override fun onStartTrackingTouch(bar: SeekBar) = Unit
                override fun onStopTrackingTouch(bar: SeekBar) = Unit
            })
        }
    }

    private fun button(id: Int, action: () -> Unit) = findViewById<Button>(id).setOnClickListener { action() }

    private fun visible(id: Int, yes: Boolean) {
        findViewById<View>(id).visibility = if (yes) View.VISIBLE else View.GONE
    }

    // ---- the settings screens ----

    private fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        else openNotificationSettings()
    }

    private fun openNotificationSettings() =
        tryOpen(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))

    @SuppressLint("BatteryLife") // an alarm that sleeps is no alarm; asking directly is the point
    private fun askForBattery() = open(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)

    private fun open(action: String, withApp: Boolean = true) =
        tryOpen(if (withApp) Intent(action, Uri.parse("package:$packageName")) else Intent(action))

    private fun tryOpen(intent: Intent) {
        try {
            startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
        }
    }
}
