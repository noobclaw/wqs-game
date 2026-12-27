package com.wqs.pocketrewind

import android.app.Activity
import com.android.billingclient.api.*

class Shop(private val activity: Activity, private val emit: (String, String) -> Unit) {
    private val ok = BillingClient.BillingResponseCode.OK
    private val queue = mutableListOf<String>()
    private var connecting = false
    private val client = BillingClient.newBuilder(activity)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .setListener { result, purchases ->
            when (result.responseCode) {
                ok -> process(purchases.orEmpty(), "buy")
                BillingClient.BillingResponseCode.USER_CANCELED -> send("cancelled")
                BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> request("restore")
                else -> send("offline")
            }
        }.build()

    private fun send(status: String) = emit(status, "")
    private fun failed(action: String) {
        if (action == "buy" || action == "restore") send("offline")
    }

    fun request(action: String): Unit = activity.runOnUiThread {
        if (client.isReady) return@runOnUiThread query(action)
        queue.add(action)
        if (connecting) return@runOnUiThread
        connecting = true
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingServiceDisconnected() = activity.runOnUiThread {
                connecting = false
                queue.toList().also { queue.clear() }.forEach(::failed)
            }
            override fun onBillingSetupFinished(result: BillingResult) = activity.runOnUiThread {
                connecting = false
                queue.toList().also { queue.clear() }.forEach {
                    if (result.responseCode == ok) query(it) else failed(it)
                }
            }
        })
    }

    private fun query(action: String) {
        val type = BillingClient.ProductType.INAPP
        if (action == "sync" || action == "restore") {
            val params = QueryPurchasesParams.newBuilder().setProductType(type).build()
            client.queryPurchasesAsync(params) { result, list ->
                if (result.responseCode == ok) process(list, action) else failed(action)
            }
            return
        }
        val item = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(Policy.PRODUCT).setProductType(type).build()
        val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(item)).build()
        client.queryProductDetailsAsync(params) { result, list ->
            val details = list.firstOrNull { it.productId == Policy.PRODUCT }
            if (result.responseCode != ok || details == null) {
                failed(action)
            } else if (action == "price") {
                details.oneTimePurchaseOfferDetails?.let { emit("price", it.formattedPrice) }
            } else activity.runOnUiThread {
                val offer = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).build()
                val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(offer)).build()
                when (client.launchBillingFlow(activity, flow).responseCode) {
                    ok -> Unit
                    BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> request("restore")
                    else -> failed(action)
                }
            }
        }
    }

    private fun process(list: List<Purchase>, action: String) {
        val purchase = list.firstOrNull { Policy.PRODUCT in it.products }
        if (purchase == null) {
            if (action != "buy") send("revoked")
            if (action == "restore") send("none")
            if (action == "buy") send("error")
            return
        }
        val granted = if (action == "buy") "verified" else "restored"
        when (Policy.state(Policy.PRODUCT, purchase.purchaseState == Purchase.PurchaseState.PURCHASED,
                purchase.purchaseState == Purchase.PurchaseState.PENDING, purchase.isAcknowledged)) {
            Policy.State.PENDING -> send("pending")
            Policy.State.INVALID -> send("error")
            Policy.State.OWNED -> send(granted)
            Policy.State.ACKNOWLEDGE -> {
                val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(purchase.purchaseToken).build()
                client.acknowledgePurchase(params) { send(if (it.responseCode == ok) granted else "offline") }
            }
        }
    }
    fun close() = client.endConnection()
}
