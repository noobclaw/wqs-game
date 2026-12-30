package com.wqs.fairpip

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.webkit.*
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.android.billingclient.api.*
import com.google.android.play.core.review.ReviewManagerFactory
import org.json.JSONObject
import java.io.File

class MainActivity : ComponentActivity() {
    companion object {
        const val SKU = "com.wqs.fairpip.full_unlock"
        const val ORIGIN = "https://appassets.androidplatform.net/"
        const val PRIVACY = "https://bigpump.cc/privacy/"
        fun asset(url: String): String? {
            if (!url.startsWith(ORIGIN)) return null
            return url.removePrefix(ORIGIN).takeIf { it.matches(Regex("[a-z0-9]+\\.(html|js|css|svg)")) }
        }
    }
    internal lateinit var web: WebView
    private lateinit var billing: BillingClient
    private var product: ProductDetails? = null
    private var connecting = false
    private var queued = "products"
    private var price = ""
    private var purchasing = false
    private val prefs by lazy { getSharedPreferences("entitlement", MODE_PRIVATE) }
    private var owned: Boolean
        get() = prefs.getBoolean(SKU, false)
        set(value) { prefs.edit().putBoolean(SKU, value).apply() }

    @SuppressLint("SetJavaScriptEnabled")
    @Suppress("DEPRECATION")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        if (Build.VERSION.SDK_INT < 35) {
            window.statusBarColor = Color.TRANSPARENT
            window.navigationBarColor = Color.TRANSPARENT
            if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        }
        web = WebView(this)
        web.setBackgroundColor(Color.rgb(35,20,14))
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mediaPlaybackRequiresUserGesture = false
            blockNetworkLoads = true
        }
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                web.requestApplyInsets()
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url.toString()
                if (url == PRIVACY) external()
                return url != ORIGIN + "index.html"
            }
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val name = asset(request.url.toString()) ?: return null
                val type = when (name.substringAfterLast('.')) {
                    "js" -> "application/javascript"
                    "svg" -> "image/svg+xml"
                    "css" -> "text/css"
                    else -> "text/html"
                }
                return runCatching { WebResourceResponse(type, "utf-8", assets.open("www/$name")) }.getOrNull()
            }
        }
        web.addJavascriptInterface(Bridge(), "FairPipAndroid")
        setContentView(web)
        ViewCompat.setOnApplyWindowInsetsListener(web) { view, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val d = view.resources.displayMetrics.density
            js("window.fairInsets?.(${i.top/d},${i.right/d},${i.bottom/d},${i.left/d})")
            insets
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.fairBack?.()") { if (it != "true") finish() }
            }
        })
        billing = BillingClient.newBuilder(this)
            .setListener { result, purchases -> runOnUiThread {
                purchasing = false
                when (result.responseCode) {
                    BillingClient.BillingResponseCode.OK -> purchases?.let { process(it,"buy") } ?: report("unavailable")
                    BillingClient.BillingResponseCode.USER_CANCELED -> report("")
                    BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> query("restore")
                    else -> report("unavailable")
                }
            } }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
        web.loadUrl(ORIGIN + "index.html")
    }
    private fun js(script: String) {
        runOnUiThread { if (!isDestroyed) web.evaluateJavascript(script, null) }
    }
    private fun report(event: String) {
        js("window.fairStore?.(${JSONObject.quote(event)},${JSONObject.quote(price)},$owned)")
    }
    private fun external() {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(PRIVACY))) }
    }
    inner class Bridge {
        @JavascriptInterface fun send(action: String, data: String) {
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                when (action) {
                    "products","buy","restore" -> {
                        web.requestApplyInsets()
                        report("products")
                        connect(action)
                    }
                    "privacy" -> external()
                    "share" -> runCatching { share(data) }
                    "review" -> {
                        val manager = ReviewManagerFactory.create(this@MainActivity)
                        manager.requestReviewFlow().addOnCompleteListener { task -> runOnUiThread {
                            if (task.isSuccessful && !isFinishing) manager.launchReviewFlow(this@MainActivity, task.result)
                        } }
                    }
                }
            }
        }
    }
    private fun share(data: String) {
        val file = File(cacheDir, "cards/FairPip.png")
        file.parentFile?.mkdirs()
        file.writeBytes(Base64.decode(data, Base64.DEFAULT))
        val uri = FileProvider.getUriForFile(this,"com.wqs.fairpip.cards",file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM,uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(intent,null))
    }
    private fun connect(action: String) {
        if (billing.isReady) { dispatch(action); return }
        if (!connecting || action != "products") queued = action
        if (connecting) return
        connecting = true
        billing.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                runOnUiThread {
                    connecting = false
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) dispatch(queued)
                    else if (queued != "products") report("unavailable")
                }
            }
            override fun onBillingServiceDisconnected() {
                runOnUiThread { connecting = false }
            }
        })
    }
    private fun dispatch(action: String) {
        if (action != "buy") query(action)
        if (action == "restore") return
        if (action == "buy" && product != null) { launch(product!!); return }
        val entry = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(SKU).setProductType(BillingClient.ProductType.INAPP).build()
        billing.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(entry)).build()) { result, details ->
            runOnUiThread {
                val p = details.productDetailsList.firstOrNull { it.productId == SKU }
                if (result.responseCode == BillingClient.BillingResponseCode.OK && p != null) {
                    product = p
                    price = p.oneTimePurchaseOfferDetails?.formattedPrice ?: ""
                    report("products")
                    if (action == "buy") launch(p)
                } else if (action == "buy") report("unavailable")
            }
        }
    }
    private fun launch(p: ProductDetails) {
        if (purchasing || isDestroyed) return
        val params = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p)
        p.oneTimePurchaseOfferDetails?.offerToken?.takeIf { it.isNotEmpty() }?.let { params.setOfferToken(it) }
        purchasing = true
        val result = billing.launchBillingFlow(this, BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(params.build())).build())
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            purchasing = false
            product = null
            if (result.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) query("restore")
            else report("unavailable")
        }
    }
    private fun query(action: String) {
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        billing.queryPurchasesAsync(params) { result, purchases -> runOnUiThread {
            if (result.responseCode == BillingClient.BillingResponseCode.OK) process(purchases,action)
            else if (action == "restore") report("unavailable")
        } }
    }
    private fun process(purchases: List<Purchase>, action: String) {
        val p = purchases.firstOrNull { SKU in it.products }
        if (p?.purchaseState == Purchase.PurchaseState.PENDING) { report("pending"); return }
        if (p != null && p.purchaseState == Purchase.PurchaseState.PURCHASED) {
            owned = true
            report("")
            if (!p.isAcknowledged) {
                val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()
                billing.acknowledgePurchase(params) { result -> runOnUiThread {
                    if (result.responseCode != BillingClient.BillingResponseCode.OK) report("unavailable")
                } }
            }
        } else {
            if (action != "buy" && !purchasing) owned = false
            report(if (action == "restore") "empty" else "products")
        }
    }
    override fun onResume() {
        super.onResume()
        web.onResume()
        js("window.fairActive?.(true)")
        connect("products")
    }
    override fun onPause() {
        js("window.fairActive?.(false)")
        web.onPause()
        super.onPause()
    }
    override fun onDestroy() {
        billing.endConnection()
        web.removeJavascriptInterface("FairPipAndroid")
        web.destroy()
        super.onDestroy()
    }
}
