from pathlib import Path
import shutil

p = Path("app/src/main/java/com/hemanta/worldstudio/MainActivity.kt")
s = p.read_text()

if "fun setAudio(base64: String" in s or "fun gemini(id: Int" in s:
    print("STOP: Bridge methods already exist.")
    raise SystemExit(0)

marker = '\n    }\n\n    @Suppress("SetJavaScriptEnabled")'
if marker not in s:
    print("ERROR: Bridge closing point not found. No changes made.")
    raise SystemExit(1)

backup = p.with_name(p.name + ".before-gemini-bridge")
shutil.copy2(p, backup)

if "import org.json.JSONObject" not in s:
    s = s.replace("import java.net.URL", "import java.net.URL\nimport org.json.JSONObject")

methods = r'''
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
'''

p.write_text(s.replace(marker, "\n" + methods + marker, 1))
print("SUCCESS: Gemini bridge added.")
print("Backup:", backup)
