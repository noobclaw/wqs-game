package com.wqs.pocketrewind

import java.io.File
import org.junit.Assert.*
import org.junit.Test

class PolicyTest {
    @Test fun billing() {
        assertEquals("com.wqs.pocketrewind.full_unlock", Policy.PRODUCT)
        assertEquals(Policy.State.INVALID, Policy.state("other", true, false, true))
        assertEquals(Policy.State.PENDING, Policy.state(Policy.PRODUCT, false, true, false))
        assertEquals(Policy.State.ACKNOWLEDGE, Policy.state(Policy.PRODUCT, true, false, false))
        assertEquals(Policy.State.OWNED, Policy.state(Policy.PRODUCT, true, false, true))
    }
    @Test fun resourcePaths() {
        assertEquals("https://appassets.androidplatform.net/assets/www/index.html", Policy.HOME)
        val home = File("src/main/" + Policy.HOME.substringAfter(".net/"))
        assertTrue(home.readText().contains("src=\"app.js\""))
        assertTrue(File(home.parentFile, "app.js").readText().contains("deviceRenderer.js"))
        assertTrue(File(home.parentFile, "assets/open.png").length() > 100000)
    }
    @Test fun manifest() {
        val xml = File("src/main/AndroidManifest.xml").readText()
        assertEquals(listOf("com.android.vending.BILLING"),
            Regex("""<uses-permission android:name="([^"]+)"""").findAll(xml).map { it.groupValues[1] }.toList())
        assertTrue(xml.contains("android:usesCleartextTraffic=\"false\""))
        assertTrue(xml.contains("android:allowBackup=\"false\""))
        assertEquals("https://bigpump.cc/privacy/", Policy.PRIVACY)
    }
    @Test fun review() {
        val day = 86_400_000L
        assertFalse(Policy.review(3*day-1, 0, 3, 0))
        assertFalse(Policy.review(3*day, 0, 2, 0))
        assertTrue(Policy.review(3*day, 0, 3, 0))
        assertFalse(Policy.review(33*day-1, 0, 3, 3*day))
        assertTrue(Policy.review(33*day, 0, 3, 3*day))
    }
}
