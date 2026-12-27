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
    private var closed = false
    private var generation = 0
    private var queuedRestore: Boolean? = null
    private val timeout = Runnable { failed() }

    // All service callbacks, including reconnections, cross the same main-thread boundary.
    private fun dispatch(block: () -> Unit) {
        main.post { if (!closed) block() }
    }
    private fun complete() {
        main.removeCallbacks(timeout)
        busy = false
        generation++
        queuedRestore?.let { restore ->
            queuedRestore = null
            refresh(restore)
        }
    }
    private fun failed() {
        product = null
        access = access.fetched(null)
        complete()
    }
    fun refresh(restore: Boolean = false) {
        if (closed) return
        if (busy) {
            queuedRestore = restore || queuedRestore == true
            return
        }
        busy = true
        val token = ++generation
        main.postDelayed(timeout,15000)
        if (billing.isReady) query(restore,token)
        else billing.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) = dispatch {
                if (token != generation) return@dispatch
                if (result.responseCode == BillingClient.BillingResponseCode.OK) query(restore,token)
                else failed()
            }
            override fun onBillingServiceDisconnected() = dispatch {
                if (!billing.isReady) failed()
            }
        })
    }
    private fun query(restore: Boolean, token: Int) {
        val request = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        billing.queryPurchasesAsync(request) { result, items ->
            dispatch {
                if (token != generation) return@dispatch
                if (result.responseCode != BillingClient.BillingResponseCode.OK) return@dispatch failed()
                val owned = items.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED && PRODUCT in it.products }
                owned.filterNot { it.isAcknowledged }.forEach(::acknowledge)
                prefs.edit().putBoolean(PRODUCT,owned.isNotEmpty()).apply()
                access = access.reconcile(owned.flatMap { it.products })
                loadPrice(if (restore || access.unlocked) access.message else "",token)
            }
        }
    }
    private fun acknowledge(purchase: Purchase) {
        val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.purchaseToken).build()
        billing.acknowledgePurchase(params) { result ->
            dispatch {
                if (result.responseCode != BillingClient.BillingResponseCode.OK && access.unlocked)
                    access = access.copy(message = "error")
            }
        }
    }
    private fun loadPrice(message: String, token: Int) {
        val request = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()
        val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(request)).build()
        billing.queryProductDetailsAsync(params) { response, details ->
            dispatch {
                if (token != generation) return@dispatch
                product = details.firstOrNull { it.productId == PRODUCT }
                val price = product?.oneTimePurchaseOfferDetails?.formattedPrice
                if (response.responseCode != BillingClient.BillingResponseCode.OK || price == null) failed()
                else {
                    access = access.fetched(price).copy(message = message)
                    complete()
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
    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) = dispatch {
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
        closed = true
        main.removeCallbacksAndMessages(null)
        billing.endConnection()
    }
}