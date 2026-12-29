package com.hemanta.worldstudio

import android.webkit.PermissionRequest
import android.content.pm.PackageManager
import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import android.webkit.WebSettings
import android.webkit.ValueCallback
import android.webkit.JavascriptInterface
import android.view.ViewGroup
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

class MainActivity : Activity() {
    private var pendingWebPermissionRequest: PermissionRequest? = null
    private val audioPermissionRequestCode = 701


    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    companion object {
        private const val FILE_CHOOSER_REQUEST = 1001
    }

    private inner class GeminiBridge {
        private val alias = "HemantaGeminiApiKey"
        private val prefs by lazy {
            getSharedPreferences("hemanta_gemini_secure", MODE_PRIVATE)
        }

        private fun secretKey(): SecretKey {
            val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val existing = store.getKey(alias, null) as? SecretKey
            if (existing != null) return existing

            val generator = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"
            )
            generator.init(
                KeyGenParameterSpec.Builder(
                    alias,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build()
            )
            return generator.generateKey()
        }

        @JavascriptInterface
        fun saveGeminiKey(value: String): Boolean {
            return try {
                if (value.isBlank() || value.length > 512) return false
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.ENCRYPT_MODE, secretKey())
                val encrypted = cipher.doFinal(value.trim().toByteArray(Charsets.UTF_8))
                val combined = cipher.iv + encrypted
                prefs.edit().putString(
                    "encrypted_key",
                    Base64.encodeToString(combined, Base64.NO_WRAP)
                ).commit()
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun getGeminiKey(): String {
            return try {
                val stored = prefs.getString("encrypted_key", null) ?: return ""
                val combined = Base64.decode(stored, Base64.NO_WRAP)
                if (combined.size <= 12) return ""
                val iv = combined.copyOfRange(0, 12)
                val encrypted = combined.copyOfRange(12, combined.size)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.DECRYPT_MODE,
                    secretKey(),
                    GCMParameterSpec(128, iv)
                )
                String(cipher.doFinal(encrypted), Charsets.UTF_8)
            } catch (_: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun hasGeminiKey(): Boolean = getGeminiKey().isNotEmpty()

        @JavascriptInterface
        fun clearGeminiKey(): Boolean {
            return prefs.edit().remove("encrypted_key").commit()
        }

        @JavascriptInterface
        fun testGeminiKey(value: String): String {
            var connection: HttpURLConnection? = null
            return try {
                if (value.isBlank() || value.length > 512) return "ERROR: Invalid API key"
                connection = (URL(
                    "https://generativelanguage.googleapis.com/v1beta/models"
                ).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 12000
                    readTimeout = 12000
                    setRequestProperty("x-goog-api-key", value.trim())
                }
                val code = connection.responseCode
                if (code == 200) {
                    "OK"
                } else {
                    val stream = connection.errorStream
                    val detail = stream?.bufferedReader()?.use { it.readText() } ?: ""
                    "ERROR: HTTP $code " + detail.take(250)
                }
            } catch (e: Exception) {
                "ERROR: " + (e.message ?: "Connection failed")
            } finally {
                connection?.disconnect()
            }
        }

        @Volatile private var pendingAudioBase64: String? = null
        @Volatile private var pendingAudioMime = "audio/wav"

        @JavascriptInterface
        fun setAudio(base64: String, mimeType: String): Boolean {
            return try {
                if (mimeType != "audio/wav" || base64.isBlank() || base64.length > 19000000) return false
                val bytes = Base64.decode(base64, Base64.DEFAULT)
                if (bytes.isEmpty() || bytes.size > 14 * 1024 * 1024) return false
                synchronized(this) {
                    pendingAudioBase64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    pendingAudioMime = mimeType
                }
                true
            } catch (_: Exception) { false }
        }

        @JavascriptInterface
        fun gemini(id: Int, prompt: String) {
            val textPrompt = prompt.take(100000)
            val audio = synchronized(this) {
                val data = pendingAudioBase64
                val mime = pendingAudioMime
                pendingAudioBase64 = null
                if (data.isNullOrBlank()) null else Pair(data, mime)
            }

            Thread {
                var connection: HttpURLConnection? = null
                try {
                    val key = getGeminiKey()
                    if (key.isBlank()) throw Exception("Gemini API key save nahi hai.")
                    if (textPrompt.isBlank()) throw Exception("Prompt khaali hai.")

                    val parts = org.json.JSONArray()
                    if (audio != null) {
                        parts.put(JSONObject().put("inline_data",
                            JSONObject().put("mime_type", audio.second).put("data", audio.first)))
                    }
                    parts.put(JSONObject().put("text", textPrompt))

                    val body = JSONObject().put("contents",
                        org.json.JSONArray().put(JSONObject()
                            .put("role", "user").put("parts", parts)))

                    connection = (URL(
                        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent"
                    ).openConnection() as HttpURLConnection).apply {
                        requestMethod = "POST"
                        connectTimeout = 20000
                        readTimeout = 120000
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                        setRequestProperty("x-goog-api-key", key)
                    }

                    connection.outputStream.use {
                        it.write(body.toString().toByteArray(Charsets.UTF_8))
                    }

                    val code = connection.responseCode
                    val stream = if (code in 200..299) connection.inputStream else connection.errorStream
                    val raw = stream?.bufferedReader()?.use { it.readText() } ?: ""
                    if (code !in 200..299) throw Exception("Gemini HTTP $code: " + raw.take(700))

                    val candidates = JSONObject(raw).optJSONArray("candidates")
                        ?: throw Exception("Gemini response nahi mila.")
                    val output = StringBuilder()
                    for (i in 0 until candidates.length()) {
                        val content = candidates.optJSONObject(i)?.optJSONObject("content") ?: continue
                        val responseParts = content.optJSONArray("parts") ?: continue
                        for (j in 0 until responseParts.length()) {
                            val t = responseParts.optJSONObject(j)?.optString("text", "") ?: ""
                            if (t.isNotBlank()) output.append(t)
                        }
                    }
                    val answer = output.toString()
                    if (answer.isBlank()) throw Exception("Gemini response khaali hai.")
                    webView.post {
                        webView.evaluateJavascript(
                            "window.onGemini($id,true,${JSONObject.quote(answer)});", null)
                    }
                } catch (e: Exception) {
                    val error = e.message ?: "Gemini request failed"
                    webView.post {
                        webView.evaluateJavascript(
                            "window.onGemini($id,false,${JSONObject.quote(error)});", null)
                    }
                } finally {
                    connection?.disconnect()
                }
            }.start()
        }

    }

    @Suppress("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        webView.layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }
        }
        webView.webChromeClient = object : WebChromeClient() {

            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val audioOnly = request.resources.all {
                        it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                    }

                    if (!audioOnly ||
                        !request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    ) {
                        request.deny()
                        return@runOnUiThread
                    }

                    if (android.os.Build.VERSION.SDK_INT < 23 ||
                        checkSelfPermission(Manifest.permission.RECORD_AUDIO) ==
                        PackageManager.PERMISSION_GRANTED
                    ) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    } else {
                        pendingWebPermissionRequest?.deny()
                        pendingWebPermissionRequest = request
                        requestPermissions(
                            arrayOf(Manifest.permission.RECORD_AUDIO),
                            audioPermissionRequestCode
                        )
                    }
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (pendingWebPermissionRequest == request) {
                    pendingWebPermissionRequest = null
                }
            }


            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback

                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(
                        Intent.EXTRA_ALLOW_MULTIPLE,
                        params.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                    )
                    putExtra(
                        Intent.EXTRA_MIME_TYPES,
                        arrayOf(
                            "model/gltf-binary",
                            "model/gltf+json",
                            "application/zip",
                            "application/octet-stream",
                            "image/*",
                            "audio/*",
                            "audio/mpeg",
                            "audio/mp4",
                            "audio/wav",
                            "audio/ogg"
                        )
                    )
                }

                return try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST)
                    true
                } catch (e: Exception) {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = null
                    false
                }
            }
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.addJavascriptInterface(GeminiBridge(), "HemantaNative")
        webView.setBackgroundColor(android.graphics.Color.rgb(10, 14, 24))
        setContentView(webView)

        if (savedInstanceState == null) {
            webView.loadUrl("https://appassets.androidplatform.net/assets/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)

        if (requestCode == audioPermissionRequestCode) {
            val request = pendingWebPermissionRequest
            pendingWebPermissionRequest = null

            if (grantResults.isNotEmpty() &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED
            ) {
                request?.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                request?.deny()
            }
        }
    }

    @Deprecated("Legacy file chooser result callback")
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == FILE_CHOOSER_REQUEST) {
            val results = if (resultCode == RESULT_OK) {
                WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            } else null
            filePathCallback?.onReceiveValue(results)
            filePathCallback = null
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Legacy back navigation")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack()
        else super.onBackPressed()
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.destroy()
        super.onDestroy()
    }
}
