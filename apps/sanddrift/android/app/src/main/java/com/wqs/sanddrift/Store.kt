package com.wqs.sanddrift

import android.app.Activity
import com.android.billingclient.api.*
import com.android.billingclient.api.BillingClient.BillingResponseCode as Code
import com.android.billingclient.api.BillingClient.ProductType.INAPP
import org.json.JSONObject

const val PRODUCT = "com.wqs.sanddrift.full_unlock"

enum class Ownership { LOCKED, PENDING, ACKNOWLEDGE, OWNED }
fun ownership(ids: List<String>, state: Int, acknowledged: Boolean): Ownership = when {
    PRODUCT !in ids -> Ownership.LOCKED
    state == Purchase.PurchaseState.PENDING -> Ownership.PENDING
    state != Purchase.PurchaseState.PURCHASED -> Ownership.LOCKED
    !acknowledged -> Ownership.ACKNOWLEDGE
    else -> Ownership.OWNED
}

class Store(private val activity: Activity, private val emit: (JSONObject) -> Unit) {
    private var closed = false
    private fun onUi(work: () -> Unit) {
        activity.runOnUiThread { if (!closed) work() }
    }
    private fun background(action: String) = action == "status" || action == "sync"

    private val client: BillingClient = BillingClient.newBuilder(activity)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .setListener { result, purchases ->
            onUi {
                when (result.responseCode) {
                    Code.USER_CANCELED -> emit(JSONObject().put("cancelled", true))
                    Code.ITEM_ALREADY_OWNED -> request("restore")
                    Code.OK -> accept(purchases.orEmpty(), false)
                    else -> error(false)
                }
            }
        }.build()
    private val waiting = mutableListOf<String>()
    private var connecting = false

    private fun error(update: Boolean, reason: String = "offline") {
        emit(JSONObject().put("error", reason).put("update", update))
    }
    fun request(action: String): Unit = onUi {
        if (client.isReady) return@onUi query(action)
        if (action !in waiting && !(background(action) && waiting.any(::background))) waiting.add(action)
        if (connecting) return@onUi
        connecting = true
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) = onUi {
                connecting = false
                val requests = waiting.toList()
                waiting.clear()
                for (op in requests) {
                    if (result.responseCode == Code.OK) query(op) else error(background(op))
                }
            }
            override fun onBillingServiceDisconnected() = onUi {
                connecting = false
                waiting.forEach { error(background(it)) }
                waiting.clear()
            }
        })
    }
    private fun query(action: String) {
        val update = background(action)
        if (update || action == "restore") {
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(INAPP).build()) { result, items ->
                onUi { if (result.responseCode == Code.OK) accept(items, update) else error(update) }
            }
            return
        }
        val product = QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(INAPP).build()
        val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(product)).build()
        client.queryProductDetailsAsync(query) { result, items ->
            onUi {
                val detail = items.firstOrNull { it.productId == PRODUCT }
                val price = detail?.oneTimePurchaseOfferDetails?.formattedPrice
                if (result.responseCode != Code.OK || detail == null || price == null) error(false)
                else if (action == "price") emit(JSONObject().put("price", price))
                else {
                    val entry = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(detail).build()
                    val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(entry)).build()
                    when (client.launchBillingFlow(activity, flow).responseCode) {
                        Code.OK -> Unit
                        Code.ITEM_ALREADY_OWNED -> request("restore")
                        else -> error(false)
                    }
                }
            }
        }
    }
    private fun accept(items: List<Purchase>, update: Boolean) {
        val item = items.firstOrNull { PRODUCT in it.products }
        val response = JSONObject().put("product", PRODUCT).put("update", update)
        when (item?.let { ownership(it.products, it.purchaseState, it.isAcknowledged) }) {
            Ownership.PENDING -> error(update, "pending")
            Ownership.OWNED -> emit(response.put("verified", true))
            Ownership.ACKNOWLEDGE -> {
                val params = AcknowledgePurchaseParams.newBuilder().setPurchaseToken(requireNotNull(item).purchaseToken).build()
                client.acknowledgePurchase(params) { result ->
                    onUi { if (result.responseCode == Code.OK) emit(response.put("verified", true)) else error(update) }
                }
            }
            else -> emit(response.put("revoked", true).put("error", "none"))
        }
    }
    fun close() = onUi {
        closed = true
        waiting.clear()
        client.endConnection()
    }
}
