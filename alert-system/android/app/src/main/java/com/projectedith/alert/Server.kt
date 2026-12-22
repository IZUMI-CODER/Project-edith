package com.projectedith.alert

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Requests to the site. Call these off the main thread. */
object Server {
    class Refused(val status: Int, val error: String) : IOException("$status $error")

    val http: OkHttpClient by lazy {
        OkHttpClient.Builder().connectTimeout(10, TimeUnit.SECONDS).callTimeout(30, TimeUnit.SECONDS).build()
    }

    /** Only tests change this. */
    @Volatile
    var base: String = BuildConfig.SERVER_URL.trimEnd('/')

    fun request(path: String, key: String?): Request.Builder =
        Request.Builder().url("$base/api/v1$path").apply { if (key != null) header("Authorization", "Bearer $key") }

    fun call(method: String, path: String, key: String?, body: JSONObject = JSONObject()): JSONObject {
        val json = body.toString().toRequestBody("application/json".toMediaType())
        http.newCall(request(path, key).method(method, json).build()).execute().use { r ->
            val answer = runCatching { JSONObject(r.body?.string().orEmpty()) }.getOrDefault(JSONObject())
            if (!r.isSuccessful) throw Refused(r.code, answer.optString("error"))
            return answer
        }
    }
}
