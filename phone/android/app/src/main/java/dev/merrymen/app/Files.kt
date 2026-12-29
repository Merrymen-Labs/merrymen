package dev.merrymen.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.webkit.ValueCallback
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.OpenDocument
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.fragment.app.FragmentActivity
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.util.Base64
import kotlin.concurrent.thread
import org.json.JSONException
import org.json.JSONObject

/**
 * A web view saves nothing by itself, and a file that the page made has an address that only the page can read. So the page's
 * own "download" links hand their bytes over. The page may not fetch a blob's address (its own rules forbid it), therefore
 * the blob is remembered when its address is made.
 */
private const val HAND_OVER = """(() => {
  if (window.top !== window) return;
  const kept = new Map(), make = URL.createObjectURL, drop = URL.revokeObjectURL, press = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = (it) => { const url = make.call(URL, it); if (it instanceof Blob) kept.set(url, it); return url; };
  URL.revokeObjectURL = (url) => { kept.delete(url); drop.call(URL, url); };
  const hand = (name, data) => merrymenFiles.postMessage(JSON.stringify({ name, data }));
  const give = (blob, name) => { const r = new FileReader(); r.onload = () => hand(name, r.result); r.onerror = () => hand(name, ""); r.readAsDataURL(blob); };
  const named = (r) => /filename="?([^";]+)/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? new URL(r.url).pathname.split("/").pop();
  const save = (a) => {
    if (!a.hasAttribute("download")) return false;
    const url = a.href, blob = kept.get(url);
    if (blob) give(blob, a.download);
    else if (url.startsWith("data:")) hand(a.download, url);
    else if (a.origin === location.origin) fetch(url).then(async (r) => { if (!r.ok) throw r; give(await r.blob(), a.download || named(r)); }).catch(() => hand("", ""));
    else return false;
    return true;
  };
  HTMLAnchorElement.prototype.click = function () { if (!save(this)) press.call(this); };
  window.addEventListener("click", (e) => { const a = e.target instanceof Element && e.target.closest("a[download]"); if (a && !e.defaultPrevented && save(a)) e.preventDefault(); });
})()"""

/** The bytes and the kind of a data address, or null. */
fun bytesOf(data: String): Pair<String, ByteArray>? {
  val (kind, body) = Regex("^data:([^;,]*)[^,]*;base64,", RegexOption.IGNORE_CASE).find(data)?.let { it.groupValues[1] to data.substring(it.value.length) } ?: return null
  return try { kind.ifEmpty { "application/octet-stream" } to Base64.getDecoder().decode(body) } catch (_: IllegalArgumentException) { null }
}

fun fileName(wanted: String) = wanted.replace(Regex("[^\\p{L}\\p{N} ._-]"), "_").trim(' ', '.').take(100).ifEmpty { "merrymen" }

/** Files into the page and out of it: always one that its owner chose, never a look at the phone's folders. */
class Files(private val activity: FragmentActivity) {
  private var waiting: ValueCallback<Array<Uri>>? = null
  private var saving: ByteArray? = null

  private val picture = activity.registerForActivityResult(PickVisualMedia()) { chosen(it) }
  private val document = activity.registerForActivityResult(OpenDocument()) { chosen(it) }
  private val place = activity.registerForActivityResult(StartActivityForResult()) { result ->
    val bytes = saving
    saving = null
    val to = result.data?.data?.takeIf { result.resultCode == Activity.RESULT_OK } ?: return@registerForActivityResult
    thread {
      runCatching { activity.contentResolver.openOutputStream(to, "wt")!!.use { it.write(bytes!!) } }
        .onFailure { activity.runOnUiThread { failed() } }
    }
  }

  fun choose(kinds: List<String>, done: ValueCallback<Array<Uri>>) {
    waiting?.onReceiveValue(null)
    waiting = done
    runCatching {
      if (kinds.isNotEmpty() && kinds.all { it.startsWith("image/") }) picture.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly))
      else document.launch(kinds.filter { '/' in it }.ifEmpty { listOf("*/*") }.toTypedArray())
    }.onFailure { chosen(null) }
  }

  private fun chosen(uri: Uri?) {
    waiting?.onReceiveValue(uri?.let { arrayOf(it) })
    waiting = null
  }

  @SuppressLint("RequiresFeature") // asked for in the first line
  fun join(page: WebView) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
    WebViewCompat.addWebMessageListener(page, "merrymenFiles", setOf(ORIGIN)) { _, message, _, isMainFrame, _ -> if (isMainFrame) save(message.data.orEmpty()) }
    WebViewCompat.addDocumentStartJavaScript(page, HAND_OVER, setOf(ORIGIN))
    // A file that comes without such a link goes the same way.
    page.setDownloadListener { url, _, _, _, _ ->
      if (isOurs(url)) page.evaluateJavascript("(() => { const a = document.createElement('a'); a.href = ${JSONObject.quote(url)}; a.download = ''; a.click(); })()", null)
    }
  }

  private fun save(text: String) {
    val all = try { JSONObject(text) } catch (_: JSONException) { return }
    val (kind, bytes) = bytesOf(all.optString("data")) ?: return failed()
    saving = bytes
    runCatching {
      place.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(kind).putExtra(Intent.EXTRA_TITLE, fileName(all.optString("name"))))
    }.onFailure { saving = null; failed() }
  }

  private fun failed() = Toast.makeText(activity, R.string.not_saved, Toast.LENGTH_LONG).show()
}
