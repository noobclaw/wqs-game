package com.wqs.sanddrift

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.Context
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
import java.io.File

const val START = "https://appassets.androidplatform.net/assets/www/index.html"
fun assetLoader(context: Context) = WebViewAssetLoader.Builder()
    .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context)).build()

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var store: Store

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        ViewCompat.setOnApplyWindowInsetsListener(web) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }
        store = Store(this) { msg ->
            runOnUiThread { web.evaluateJavascript("window.sandStore?.($msg)", null) }
        }
        val assets = assetLoader(this)
        web.settings.apply {
            javaScriptEnabled = true
            mediaPlaybackRequiresUserGesture = false
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            blockNetworkLoads = true
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                request.url.toString() != START
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
                assets.shouldInterceptRequest(request.url) ?: WebResourceResponse("text/plain", "UTF-8", null)
        }
        web.addJavascriptInterface(Bridge(), "SandDrift")
        web.loadUrl(START)
    }
    inner class Bridge {
        @JavascriptInterface fun send(action: String, data: String) {
            runOnUiThread {
                if (web.url != START) return@runOnUiThread
                when (action) {
                    "privacy" -> startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://bigpump.cc/privacy/")))
                    "light" -> web.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                    "medium" -> web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                    "price", "purchase", "restore", "status" -> store.request(action)
                    "share" -> share(data)
                    "review" -> {
                        val manager = ReviewManagerFactory.create(this@MainActivity)
                        manager.requestReviewFlow().addOnSuccessListener {
                            manager.launchReviewFlow(this@MainActivity, it)
                        }
                    }
                }
            }
        }
    }
    private fun share(data: String) {
        val dir = File(cacheDir, "cards").apply { mkdirs() }
        val file = File(dir, "SandDrift.png")
        file.writeBytes(Base64.decode(data, Base64.DEFAULT))
        val uri = FileProvider.getUriForFile(this, "$packageName.cards", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(intent, null))
    }
    override fun onPause() {
        web.evaluateJavascript("window.sandActive?.(false)", null)
        web.onPause()
        super.onPause()
    }
    override fun onResume() {
        super.onResume()
        web.onResume()
        store.request("sync")
        web.evaluateJavascript("window.sandActive?.(true)", null)
    }
    override fun onDestroy() {
        store.close()
        web.destroy()
        super.onDestroy()
    }
}
