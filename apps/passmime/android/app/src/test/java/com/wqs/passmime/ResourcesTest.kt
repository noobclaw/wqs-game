package com.wqs.passmime

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.test.core.app.ApplicationProvider
import kotlinx.serialization.json.Json
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.ByteArrayOutputStream

@RunWith(RobolectricTestRunner::class)
@Config(sdk=[34])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ResourcesTest {
    private val context get() = ApplicationProvider.getApplicationContext<Context>()
    @Test fun languagePairsAndDecks() {
        val data = context.assets.open("decks.json").bufferedReader().use { Json.decodeFromString<Catalog>(it.readText()) }
        assertEquals(18,data.decks.size)
        assertEquals(listOf("animals","food","sports","awkward"),data.decks.filter { it.free }.map { it.id })
        assertEquals(11,languages.size)
        assertEquals(96,labels.size)
        assertEquals(data.decks.size,glows.size)
        for (deck in data.decks) assertEquals(512,context.badge(deck.id).width)
        for(lang in languages) {
            val l = context.translated(lang)
            assertEquals(0,labels.keys.count { l(it).isBlank() })
            for(d in data.decks) {
                assertEquals(120,d.words.map { it.getValue(lang) }.distinct().size)
                assertEquals(120,d.cards(lang,"",false,true).count { it.taboo.size == 2 })
                for (second in languages) assertEquals(0,d.cards(lang,second,false).count { it.subtitle.isBlank() })
            }
        }
        assertEquals("الإعدادات",context.translated("ar")("settings"))
        assertEquals("設定",context.translated("zh-Hant")("settings"))
        assertEquals(Card("Elephant","فيل"),data.decks.first().cards("en","ar",false).first())
    }
    @Test fun sharePngAndHideNames() {
        val score = Score(name="Maya",good=8,passed=2)
        val visible = ResultCard.render(context,score,"en",false)
        val hidden = ResultCard.render(context,score,"en",true)
        val anonymous = ResultCard.render(context,score.copy(name="Noah"),"en",true)
        val stream = ByteArrayOutputStream()
        assertTrue(visible.compress(Bitmap.CompressFormat.PNG,100,stream))
        val png = BitmapFactory.decodeByteArray(stream.toByteArray(),0,stream.size())
        assertEquals(1080,png.width)
        assertEquals(1350,png.height)
        assertEquals(android.graphics.Color.WHITE,png.getPixel(130,890))
        assertNotEquals(png.getPixel(0,0),png.getPixel(130,890))
        assertFalse(hidden.sameAs(visible))
        assertTrue(hidden.sameAs(anonymous))
    }
}