package com.wqs.passmime

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.compose.runtime.*
import com.android.billingclient.api.*

class Shop(private val activity: Activity) : PurchasesUpdatedListener {
    private val prefs = activity.getSharedPreferences("store",Context.MODE_PRIVATE)
    var access by mutableStateOf(Access(unlocked = prefs.getBoolean(PRODUCT,false)))
        private set
    var busy by mutableStateOf(false)
        private set
    private var product: ProductDetails? = null
    private val main = Handler(Looper.getMainLooper())
    private val billing = BillingClient.newBuilder(activity)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .setListener(this).build()
    private val timeout = Runnable { failed() }
    private fun failed() {
        main.removeCallbacks(timeout)
        busy = false
        access = access.fetched(null)
    }
    fun refresh(restore: Boolean = false) {
        if (busy) return
        busy = true
        main.postDelayed(timeout,15000)
        if (billing.isReady) query(restore)
        else billing.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) query(restore) else failed()
            }
            override fun onBillingServiceDisconnected() = failed()
        })
    }
    private fun query(restore: Boolean) {
        val purchases = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        billing.queryPurchasesAsync(purchases) { result, items ->
            if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                failed()
            } else {
                val owned = items.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED && PRODUCT in it.products }
                owned.filterNot { it.isAcknowledged }.forEach { p ->
                    val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()
                    billing.acknowledgePurchase(params) { ack ->
                        if (ack.responseCode != BillingClient.BillingResponseCode.OK) failed()
                    }
                }
                prefs.edit().putBoolean(PRODUCT,owned.isNotEmpty()).apply()
                access = access.reconcile(owned.flatMap { it.products })
                val message = if (restore || access.unlocked) access.message else ""
                val request = QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()
                val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(request)).build()
                billing.queryProductDetailsAsync(params) { response, details ->
                    main.removeCallbacks(timeout)
                    busy = false
                    product = details.firstOrNull { it.productId == PRODUCT }
                    val price = product?.oneTimePurchaseOfferDetails?.formattedPrice
                    if (response.responseCode != BillingClient.BillingResponseCode.OK || price == null) failed()
                    else access = access.fetched(price).copy(message = message)
                }
            }
        }
    }
    fun purchase() {
        if (busy) return
        val item = product ?: return failed()
        val details = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(item).build()
        val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(details)).build()
        val result = billing.launchBillingFlow(activity,flow)
        if (result.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) refresh(true)
        else if (result.responseCode != BillingClient.BillingResponseCode.OK) failed()
    }
    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                if (purchases?.any { it.purchaseState == Purchase.PurchaseState.PENDING } == true)
                    access = access.copy(message = "pending")
                else refresh(true)
            }
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> refresh(true)
            BillingClient.BillingResponseCode.USER_CANCELED -> Unit
            else -> failed()
        }
    }
    fun close() {
        main.removeCallbacks(timeout)
        billing.endConnection()
    }
}