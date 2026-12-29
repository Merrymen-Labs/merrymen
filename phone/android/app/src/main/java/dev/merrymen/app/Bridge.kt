package dev.merrymen.app

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.ClipData
import android.content.Intent
import android.webkit.WebView
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.HapticFeedbackConstantsCompat
import androidx.core.view.ViewCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.File
import java.util.Base64
import org.json.JSONException
import org.json.JSONObject

/** One question of the page, as phone/README.md has it. */
class Ask(private val all: JSONObject) {
  val id: Any = all.get("id")
  val ask: String = all.getString("ask")
  fun word(name: String): String? = (all.opt(name) as? String)?.takeIf { it.isNotBlank() }
  fun answer(why: String?): String = JSONObject().put("id", id).put("ok", why == null).putOpt("why", why).toString()
}

/** What cannot be read has no number to answer to. */
fun readAsk(text: String?): Ask? = try { Ask(JSONObject(text.orEmpty())) } catch (_: JSONException) { null }

private const val PNG = "data:image/png;base64,"
private const val MOST = 3 * 1024 * 1024
private val PNG_BEGINS = byteArrayOf(0x89.toByte(), 'P'.code.toByte(), 'N'.code.toByte(), 'G'.code.toByte())

/** The picture's bytes, or null when it is none or too large. */
fun pictureOf(data: String): ByteArray? {
  if (!data.startsWith(PNG) || data.length > PNG.length + MOST / 3 * 4 + 4) return null
  val bytes = try { Base64.getDecoder().decode(data.substring(PNG.length)) } catch (_: IllegalArgumentException) { return null }
  return bytes.takeIf { it.size <= MOST && it.take(4) == PNG_BEGINS.toList() }
}

class Bridge(private val activity: FragmentActivity, private val ready: () -> Unit) {
  private var facing = false

  @SuppressLint("RequiresFeature") // asked for in the first line
  fun join(page: WebView) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
    WebViewCompat.addWebMessageListener(page, "merrymenShell", setOf(ORIGIN)) { view, message, _, isMainFrame, reply ->
      val ask = readAsk(message.data)
      if (isMainFrame && ask != null) take(view, ask) { why -> reply.postMessage(ask.answer(why)) }
    }
  }

  private fun take(view: WebView, ask: Ask, done: (String?) -> Unit) = when (ask.ask) {
    "face" -> face(ask.word("why")?.take(120), done)
    "buzz" -> done(if (buzz(view, ask.word("kind"))) null else "unknown")
    "share" -> done(if (share(ask)) null else "no")
    "ready" -> { ready(); done(null) }
    else -> done("unknown")
  }

  private fun face(why: String?, done: (String?) -> Unit) {
    if (!activity.getSystemService(KeyguardManager::class.java).isDeviceSecure) return done("none")
    if (facing || !activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return done("no")
    facing = true
    val seen = object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { facing = false; done(null) }
      override fun onAuthenticationError(code: Int, text: CharSequence) {
        facing = false
        done(if (code == BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL) "none" else "no")
      }
    }
    BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), seen).authenticate(
      BiometricPrompt.PromptInfo.Builder().setTitle(activity.getString(R.string.app_name)).setSubtitle(why)
        .setAllowedAuthenticators(BIOMETRIC_WEAK or DEVICE_CREDENTIAL).build(),
    )
  }

  private fun buzz(view: WebView, kind: String?): Boolean {
    ViewCompat.performHapticFeedback(view, when (kind) {
      "tap" -> HapticFeedbackConstantsCompat.CONTEXT_CLICK
      "good" -> HapticFeedbackConstantsCompat.CONFIRM
      "bad" -> HapticFeedbackConstantsCompat.REJECT
      else -> return false
    })
    return true
  }

  private fun share(ask: Ask): Boolean {
    val url = ask.word("url")
    if (url != null && !url.startsWith("https://")) return false
    val text = listOfNotNull(ask.word("text"), url).joinToString("\n").ifEmpty { ask.word("title").orEmpty() }
    val picture = ask.word("picture")?.let { pictureOf(it) ?: return false }
    if (text.isEmpty() && picture == null) return false
    return runCatching {
      val send = Intent(Intent.ACTION_SEND).setType("text/plain")
      if (text.isNotEmpty()) send.putExtra(Intent.EXTRA_TEXT, text)
      ask.word("title")?.let { send.putExtra(Intent.EXTRA_SUBJECT, it).putExtra(Intent.EXTRA_TITLE, it) }
      if (picture != null) {
        val folder = File(activity.cacheDir, "shared").apply { deleteRecursively(); mkdirs() }
        // A new name each time: the phone remembers what the picture of a name looked like.
        val file = File(folder, "merrymen-${System.currentTimeMillis()}.png").apply { writeBytes(picture) }
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.shared", file)
        send.setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newRawUri(null, uri)
      }
      activity.startActivity(Intent.createChooser(send, null))
    }.isSuccess
  }
}
