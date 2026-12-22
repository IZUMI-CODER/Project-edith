package com.projectedith.alert

import android.content.Intent

/** A real alert, or a test of one. Each has its own look, sound, vibration and length. */
enum class Kind(val key: String, val ringMs: Long, val weight: Int) {
    TEST("test", 12_000, 1),
    CALL("call", 5 * 60_000, 2);

    companion object {
        // Anything unrecognised (including "emergency" from older senders) is a real alert: better loud than missed.
        fun of(key: String?): Kind = entries.firstOrNull { it.key == key } ?: CALL
    }
}

data class Alert(
    val id: String,
    val attempt: Int,
    val kind: Kind,
    val message: String,
    val sender: String,
    val sentAt: Long,
    val hasVoice: Boolean,
) {
    fun putInto(intent: Intent): Intent = intent
        .putExtra("id", id).putExtra("attempt", attempt).putExtra("kind", kind.key).putExtra("message", message)
        .putExtra("sender", sender).putExtra("sent_at", sentAt).putExtra("voice", hasVoice)

    companion object {
        fun from(data: Map<String, String>) = Alert(
            id = data["id"].orEmpty(),
            attempt = data["attempt"]?.toIntOrNull() ?: 1,
            kind = Kind.of(data["kind"]),
            message = data["message"].orEmpty(),
            sender = data["sender"].orEmpty(),
            sentAt = data["sent_at"]?.toLongOrNull() ?: System.currentTimeMillis(),
            hasVoice = data["voice"] == "1",
        )

        fun from(intent: Intent): Alert? {
            val id = intent.getStringExtra("id") ?: return null
            return Alert(
                id, intent.getIntExtra("attempt", 1), Kind.of(intent.getStringExtra("kind")),
                intent.getStringExtra("message").orEmpty(), intent.getStringExtra("sender").orEmpty(),
                intent.getLongExtra("sent_at", System.currentTimeMillis()), intent.getBooleanExtra("voice", false),
            )
        }

        /** The "try it" button in the app itself. Nobody is told about it. */
        fun sample(kind: Kind) = Alert("", 1, kind, "", "", System.currentTimeMillis(), false)
    }
}
