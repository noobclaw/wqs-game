package com.wqs.pocketrewind

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.webkit.*
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import com.google.android.play.core.review.ReviewManagerFactory
import org.json.JSONObject
import java.io.File

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var shop: Shop
    private val prefs by lazy { getSharedPreferences("workshop", MODE_PRIVATE) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!prefs.contains("installed")) prefs.edit().putLong("installed", System.currentTimeMillis()).apply()
        val assetsLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this)
        shop = Shop(this) { state, value ->
            runOnUiThread {
                if (!isDestroyed) web.evaluateJavascript(
                    "window.workshopEvent?.('$state','${Policy.PRODUCT}',${JSONObject.quote(value)})", null)
            }
        }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            blockNetworkLoads = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val response = assetsLoader.shouldInterceptRequest(request.url)
                if (request.url.path?.endsWith(".js") == true) response?.mimeType = "text/javascript"
                return response ?: WebResourceResponse("text/plain", "utf-8", 403, "Local only", emptyMap(), null)
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                request.url.toString() != Policy.HOME
        }
        web.addJavascriptInterface(Bridge(), "Workshop")
        ViewCompat.setOnApplyWindowInsetsListener(web) { view, insets ->
            val safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            insets
        }
        setContentView(web)
        web.loadUrl(Policy.HOME)
    }

    private inner class Bridge {
        @JavascriptInterface
        fun postMessage(raw: String) {
            val body = runCatching { JSONObject(raw) }.getOrNull() ?: return
            val value = body.optString("value")
            runOnUiThread {
                if (isDestroyed || web.url != Policy.HOME) return@runOnUiThread
                when (val action = body.optString("action")) {
                    "price" -> shop.request(action)
                    "buy", "restore", "sync" -> if (value == Policy.PRODUCT) shop.request(action)
                    "privacy" -> runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Policy.PRIVACY))) }
                    "share" -> share(value)
                    "review" -> review(JSONObject(value).optInt("devices"))
                    "haptic" -> web.performHapticFeedback(if (value == "alive")
                        HapticFeedbackConstants.LONG_PRESS else HapticFeedbackConstants.KEYBOARD_TAP)
                }
            }
        }
    }
    private fun share(payload: String) {
        val file = File(File(cacheDir, "cards").apply { mkdirs() }, "PocketRewind.png")
        file.writeBytes(Base64.decode(payload, Base64.DEFAULT))
        val uri = FileProvider.getUriForFile(this, "$packageName.cards", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(send, null))
    }
    private fun review(count: Int) {
        val now = System.currentTimeMillis()
        if (!Policy.review(now, prefs.getLong("installed", now), count, prefs.getLong("review", 0))) return
        prefs.edit().putLong("review", now).apply()
        val manager = ReviewManagerFactory.create(this)
        manager.requestReviewFlow().addOnSuccessListener { manager.launchReviewFlow(this, it) }
    }
    override fun onPause() {
        web.evaluateJavascript("window.workshopPause?.(true)", null)
        web.onPause()
        super.onPause()
    }
    override fun onResume() {
        super.onResume()
        web.onResume()
        shop.request("sync")
        web.evaluateJavascript("window.workshopPause?.(false)", null)
    }
    override fun onDestroy() {
        shop.close()
        web.removeJavascriptInterface("Workshop")
        web.destroy()
        super.onDestroy()
    }
}
