package com.wqs.fairpip

import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class MainActivityTest {
    @Test fun isolatedAssets() {
        assertEquals("engine.js", MainActivity.asset(MainActivity.ORIGIN+"engine.js"))
        assertEquals("i18n.js", MainActivity.asset(MainActivity.ORIGIN+"i18n.js"))
        assertNull(MainActivity.asset("https://other.example/engine.js"))
        assertNull(MainActivity.asset(MainActivity.ORIGIN+"../store.js"))
        assertNull(MainActivity.asset(MainActivity.ORIGIN+"%2fprivate"))
    }
    @Test fun localWebView() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).create()
        val activity = controller.get()
        assertEquals("com.wqs.fairpip",activity.packageName)
        assertTrue(activity.web.settings.javaScriptEnabled)
        assertFalse(activity.web.settings.mediaPlaybackRequiresUserGesture)
        assertFalse(activity.web.settings.allowFileAccess)
        assertTrue(activity.assets.open("www/index.html").bufferedReader().use { "engine.js" in it.readText() })
        controller.destroy()
    }
}
