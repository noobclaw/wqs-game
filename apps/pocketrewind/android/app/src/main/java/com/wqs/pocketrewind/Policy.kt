package com.wqs.pocketrewind

object Policy {
    const val PRODUCT = "com.wqs.pocketrewind.full_unlock"
    const val PRIVACY = "https://bigpump.cc/privacy/"
    const val HOME = "https://appassets.androidplatform.net/assets/www/index.html"

    enum class State { INVALID, PENDING, ACKNOWLEDGE, OWNED }
    fun state(product: String, purchased: Boolean, pending: Boolean, acknowledged: Boolean): State = when {
        product != PRODUCT -> State.INVALID
        pending -> State.PENDING
        !purchased -> State.INVALID
        !acknowledged -> State.ACKNOWLEDGE
        else -> State.OWNED
    }
    fun review(now: Long, installed: Long, count: Int, last: Long): Boolean {
        val day = 86_400_000L
        return count >= 3 && now - installed >= 3 * day && (last == 0L || now - last >= 30 * day)
    }
}
