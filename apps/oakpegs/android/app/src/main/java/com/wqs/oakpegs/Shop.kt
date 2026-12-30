package com.wqs.oakpegs

import android.app.Activity
import com.android.billingclient.api.*
import org.json.JSONObject

const val SKU = "com.wqs.oakpegs.full_unlock"

data class Access(val owned: Boolean, val notice: String = "") {
    fun sync(ok: Boolean, purchased: Boolean, pending: Boolean, restore: Boolean) = when {
        !ok -> Access(owned, "offline")
        purchased -> Access(true)
        pending -> Access(false, "pending")
        restore -> Access(false, "empty")
        else -> Access(false)
    }
}

class Shop(private val activity: Activity, private val notify: (JSONObject) -> Unit) {
    private val prefs = activity.getSharedPreferences("store", Activity.MODE_PRIVATE)
    private var access = Access(prefs.getBoolean(SKU, false))
    private var price = ""
    private var connecting = false
    private var waiting = false
    private var inFlight = false
    private var restoring = false
    private val acknowledgments = mutableSetOf<String>()
    private val client = BillingClient.newBuilder(activity)
        .setListener { result, list ->
            activity.runOnUiThread {
                if (!activity.isDestroyed && !activity.isFinishing) updated(result, list.orEmpty())
            }
        }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    private fun send(status: String = access.notice) {
        val notice = if ((waiting || inFlight) && !access.owned && status.isEmpty()) "pending" else status
        notify(JSONObject().put("product", SKU).put("owned", access.owned).put("price", price).put("status", notice))
    }
    fun request(action: String) {
        if ((waiting || inFlight || restoring) && action != "products") return send("pending")
        if (action == "restore") restoring = true
        if (action == "buy" && !access.owned) waiting = true
        send(if (waiting || restoring) "pending" else "")
        if (connecting) return
        if (client.isReady) return refresh()
        connecting = true
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) = activity.runOnUiThread {
                if (activity.isDestroyed || activity.isFinishing) return@runOnUiThread
                connecting = false
                if (result.responseCode == BillingClient.BillingResponseCode.OK) refresh()
                else fail()
            }
            override fun onBillingServiceDisconnected() = activity.runOnUiThread {
                if (activity.isDestroyed || activity.isFinishing) return@runOnUiThread
                connecting = false
                fail()
            }
        })
    }
    private fun fail() {
        waiting = false
        restoring = false
        send("offline")
    }
    private fun refresh() {
        val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()
        client.queryPurchasesAsync(params) { result, purchases ->
            activity.runOnUiThread {
                if (activity.isDestroyed) return@runOnUiThread
                val ok = result.responseCode == BillingClient.BillingResponseCode.OK
                val items = purchases.filter { SKU in it.products }
                val valid = items.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
                access = access.sync(ok, valid.isNotEmpty(),
                    items.any { it.purchaseState == Purchase.PurchaseState.PENDING }, restoring)
                restoring = false
                if (!ok) { fail(); return@runOnUiThread }
                prefs.edit().putBoolean(SKU, access.owned).apply()
                send()
                valid.filterNot { it.isAcknowledged }.forEach { purchase ->
                    val token = purchase.purchaseToken
                    if (acknowledgments.add(token)) {
                        client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build()) {
                            response -> activity.runOnUiThread ack@{
                                if (activity.isDestroyed) return@ack
                                acknowledgments.remove(token)
                                if (response.responseCode != BillingClient.BillingResponseCode.OK) send("offline")
                            }
                        }
                    }
                }
                if (access.owned || access.notice == "pending") { waiting = false; inFlight = false }
                details()
            }
        }
    }
    private fun details() {
        val item = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(SKU).setProductType(BillingClient.ProductType.INAPP).build()
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(item)).build()) { result, data ->
            activity.runOnUiThread {
                if (activity.isDestroyed) return@runOnUiThread
                val product = data.productDetailsList.firstOrNull { it.productId == SKU }
                val offer = product?.oneTimePurchaseOfferDetailsList?.firstOrNull() ?: product?.oneTimePurchaseOfferDetails
                if (product == null || offer == null || result.responseCode != BillingClient.BillingResponseCode.OK) {
                    fail(); return@runOnUiThread
                }
                price = offer.formattedPrice
                send()
                if (waiting && !access.owned && !activity.isFinishing) {
                    waiting = false
                    inFlight = true
                    val args = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product)
                    offer.offerToken?.takeIf { it.isNotBlank() }?.let { args.setOfferToken(it) }
                    val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(args.build())).build()
                    val response = client.launchBillingFlow(activity, flow)
                    if (response.responseCode != BillingClient.BillingResponseCode.OK) { inFlight = false; fail() }
                }
            }
        }
    }
    private fun updated(result: BillingResult, items: List<Purchase>) {
        inFlight = false
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> if (items.any { SKU in it.products }) refresh() else fail()
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> refresh()
            BillingClient.BillingResponseCode.USER_CANCELED -> send("")
            else -> fail()
        }
    }
    fun close() = client.endConnection()
}
