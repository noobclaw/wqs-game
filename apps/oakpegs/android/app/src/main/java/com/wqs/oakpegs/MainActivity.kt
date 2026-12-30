package com.wqs.oakpegs

import android.annotation.SuppressLint
import android.graphics.Color
import android.content.Intent
import android.os.Bundle
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.webkit.*
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import com.google.android.play.core.review.ReviewManagerFactory
import org.json.JSONObject
import java.io.File

class MainActivity : ComponentActivity() {
    lateinit var table: WebView
    private lateinit var shop: Shop
    private val home = "https://appassets.androidplatform.net/assets/www/index.html"
    private val privacy = "https://bigpump.cc/privacy/"

    private var insetScript = ""

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val transparent = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = transparent, navigationBarStyle = transparent)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                js("window.oakBack?.()") { handled ->
                    if (handled == "false" && !isDestroyed && !isFinishing) finish()
                }
            }
        })
        table = WebView(this)
        table.setBackgroundColor(0xff102d23.toInt())
        setContentView(table)
        ViewCompat.setOnApplyWindowInsetsListener(table) { _, insets ->
            val pad = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            insetScript = """(function(){
                const css=document.documentElement.style
                css.setProperty('--left', ${pad.left}/devicePixelRatio+'px')
                css.setProperty('--right', ${pad.right}/devicePixelRatio+'px')
                css.setProperty('--top', ${pad.top}/devicePixelRatio+'px')
                css.setProperty('--bottom', ${pad.bottom}/devicePixelRatio+'px')
            })()"""
            js(insetScript)
            insets
        }
        shop = Shop(this) { json -> js("window.oakStore?.($json)") }
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        table.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
        }
        table.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                if (url == home && insetScript.isNotEmpty()) js(insetScript)
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url) ?: WebResourceResponse("text/plain", "utf-8", null)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.toString() == privacy) {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                }
                return request.url.toString() != home
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        }
        table.addJavascriptInterface(Bridge(), "OakNative")
        table.loadUrl(home)
    }
    private fun js(script: String, result: ValueCallback<String>? = null) {
        runOnUiThread {
            if (!isDestroyed && !isFinishing) table.evaluateJavascript(script, result)
        }
    }
    inner class Bridge {
        @JavascriptInterface fun send(raw: String) {
            val message = runCatching { JSONObject(raw) }.getOrNull() ?: return
            if (message.optString("product") != SKU) return
            runOnUiThread {
                if (isDestroyed || table.url != home) return@runOnUiThread
                when (val action = message.optString("action")) {
                    "buy", "restore", "products" -> shop.request(action)
                    "haptic" -> table.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
                    "review" -> {
                        val manager = ReviewManagerFactory.create(this@MainActivity)
                        manager.requestReviewFlow().addOnSuccessListener { info ->
                            if (!isDestroyed) manager.launchReviewFlow(this@MainActivity, info)
                        }
                    }
                    "share" -> share(message.optString("data"))
                }
            }
        }
    }
    private fun share(data: String) {
        if (data.length !in 1..8000000) return
        runCatching {
            val file = File(File(cacheDir, "cards").apply { mkdirs() }, "OakPegs.png")
            file.writeBytes(Base64.decode(data, Base64.DEFAULT))
            val uri = FileProvider.getUriForFile(this, "com.wqs.oakpegs.files", file)
            val intent = Intent(Intent.ACTION_SEND).setType("image/png")
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            startActivity(Intent.createChooser(intent, null))
        }
    }
    override fun onResume() {
        super.onResume()
        table.onResume()
        js("window.oakLifecycle?.(true)")
        shop.request("products")
    }
    override fun onPause() {
        js("window.oakLifecycle?.(false)")
        table.onPause()
        super.onPause()
    }
    override fun onDestroy() {
        shop.close()
        table.removeJavascriptInterface("OakNative")
        table.destroy()
        super.onDestroy()
    }
}
