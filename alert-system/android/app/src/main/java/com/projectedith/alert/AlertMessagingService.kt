package com.projectedith.alert

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlin.concurrent.thread

/** Route 2: Google. Reaches the phone when the direct line is down. */
class AlertMessagingService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        if (Prefs.key(this) == null) return
        AlertHandler.handle(this, message.data, if (message.priority == RemoteMessage.PRIORITY_HIGH) "Google" else "Google (slowed)")
        ListenerService.start(this) // in case the phone had stopped it
    }

    /** Google changes a phone's push address now and then; the family needs the new one. */
    override fun onNewToken(token: String) {
        thread(name = "edith-hello") { Pairing.hello(this, token) }
    }
}
