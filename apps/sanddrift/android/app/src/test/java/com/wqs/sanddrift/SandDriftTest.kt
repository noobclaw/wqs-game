package com.wqs.sanddrift

import android.net.Uri
import android.content.pm.PackageManager
import com.android.billingclient.api.Purchase.PurchaseState
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SandDriftTest {
    @Test fun billing() {
        val ids = listOf("com.wqs.sanddrift.full_unlock")
        assertEquals(Ownership.LOCKED, ownership(listOf("other"), PurchaseState.PURCHASED, true))
        assertEquals(Ownership.PENDING, ownership(ids, PurchaseState.PENDING, true))
        assertEquals(Ownership.ACKNOWLEDGE, ownership(ids, PurchaseState.PURCHASED, false))
        assertEquals(Ownership.OWNED, ownership(ids, PurchaseState.PURCHASED, true))
    }
    @Test fun offlineBundle() {
        val loader = assetLoader(RuntimeEnvironment.getApplication())
        fun read(url: String) = requireNotNull(loader.shouldInterceptRequest(Uri.parse(url))).data.bufferedReader().use { it.readText() }
        assertTrue(read(START).contains("type=\"module\""))
        assertTrue(read(START.replace("index.html","app.js")).contains("engine/sandEngine.js"))
        assertTrue(read(START.replace("index.html","engine/sandEngine.js")).contains("class SandEngine"))
        assertNull(loader.shouldInterceptRequest(Uri.parse("https://example.org/assets/www/index.html")))
    }
    @Test fun permissions() {
        val app = RuntimeEnvironment.getApplication()
        val permissions = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty()
        assertEquals("com.wqs.sanddrift", app.packageName)
        assertTrue("com.android.vending.BILLING" in permissions)
        assertFalse(permissions.any { it.contains(Regex("LOCATION|CAMERA|CONTACTS|AD[_]ID|MICROPHONE|RECORD_AUDIO")) })
    }
}
