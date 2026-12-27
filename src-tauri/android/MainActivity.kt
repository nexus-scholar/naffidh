package io.github.nexusscholar.naffidh

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

class MainActivity : TauriActivity() {
    private var receiver: JavaScriptReplyProxy? = null
    private var pending: String? = null

    private fun receive(request: Intent) {
        val uri = request.data ?: return
        if (request.action != Intent.ACTION_VIEW || uri.scheme != "content") return
        if (request.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION == 0) return
        if (request.type != "application/vnd.nexusscholar.naffidh+json" &&
            uri.path?.endsWith(".flow", ignoreCase = true) != true) return
        pending = uri.toString()
        deliver()
    }

    private fun deliver() {
        val target = receiver ?: return
        val document = pending ?: return
        pending = null
        target.postMessage(document)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receive(intent)
    }

    override fun onWebViewCreate(webView: WebView) {
        super.onWebViewCreate(webView)
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        val origins = setOf("http://tauri.localhost", "https://tauri.localhost")
        WebViewCompat.addWebMessageListener(webView, "NaffidhDocuments", origins) {
            _, message, _, mainFrame, reply ->
            if (mainFrame && message.data == "ready") {
                receiver = reply
                deliver()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) receive(intent)

        // Resize the WebView's parent so that the editor's viewport includes
        // only the area above the keyboard and between the system bars.
        val content = findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(content)
    }
}
