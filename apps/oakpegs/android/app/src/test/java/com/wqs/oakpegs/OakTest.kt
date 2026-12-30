package com.wqs.oakpegs

import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.Shadows.shadowOf
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

class AccessTest {
    @Test fun offlineCache() = assertEquals(Access(true, "offline"), Access(true).sync(false,false,false,true))
    @Test fun pendingNeverGrants() = assertEquals(Access(false,"pending"), Access(false).sync(true,false,true,false))
    @Test fun restore() = assertEquals(Access(true), Access(false).sync(true,true,false,true))
    @Test fun refund() = assertEquals(Access(false,"empty"), Access(true).sync(true,false,false,true))
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ShellTest {
    @Test fun offlineAssets() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).create()
        val view = controller.get().table
        assertEquals("https://appassets.androidplatform.net/assets/www/index.html", shadowOf(view).lastLoadedUrl)
        assertTrue(view.settings.javaScriptEnabled)
        assertTrue(view.settings.domStorageEnabled)
        assertFalse(view.settings.mediaPlaybackRequiresUserGesture)
        assertFalse(view.settings.allowFileAccess)
        assertTrue(view.context.assets.open("www/engine.js").use { it.read() } >= 0)
        controller.destroy()
    }
}
