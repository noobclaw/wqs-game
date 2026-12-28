package com.wqs.passmime

import org.junit.Assert.*
import org.junit.Test
import org.junit.Rule
import org.junit.rules.TemporaryFolder
import kotlinx.serialization.json.Json

class RulesTest {
    @get:Rule val temp = TemporaryFolder()
    private fun active(vararg words: String, duration:Int = 60) = GameEngine(words.map { Card(it) },duration,5).apply {
        start()
        repeat(3) { tick() }
    }
    @Test fun orderedAnswers() {
        val g = active("Cat","Dog","Bird")
        g.answer(Outcome.CORRECT)
        g.answer(Outcome.PASSED)
        g.answer(Outcome.CORRECT)
        assertEquals(2,g.correctCount)
        assertEquals(1,g.passCount)
        assertEquals(listOf("Cat","Dog","Bird"),g.results.map { it.card.word })
        assertEquals(listOf(Outcome.CORRECT,Outcome.PASSED,Outcome.CORRECT),g.results.map { it.outcome })
    }
    @Test fun streaks() {
        val g = active("A","B")
        assertEquals(0,g.currentStreak)
        assertEquals(0,g.bestStreak)
        for (n in 1..4) {
            g.answer(Outcome.CORRECT)
            assertEquals(n,g.currentStreak)
            assertEquals(n,g.bestStreak)
            assertEquals(n >= 3,g.onStreak)
        }
        g.pause()
        g.answer(Outcome.PASSED)
        assertEquals(4,g.currentStreak)
        g.resume()
        g.answer(Outcome.PASSED)
        assertEquals(0,g.currentStreak)
        assertFalse(g.onStreak)
        assertEquals(4,g.bestStreak)
        g.answer(Outcome.CORRECT)
        assertEquals(1,g.currentStreak)
        assertEquals(4,g.bestStreak)
    }
    @Test fun tiltHysteresis() {
        val t = TiltClassifier()
        val result = listOf(t.feed(55.0,0),t.feed(60.0,100),t.feed(55.0,800),t.feed(0.0,900),t.feed(52.0,1650))
        assertEquals(listOf(Outcome.CORRECT,null,null,null,Outcome.CORRECT),result)
        assertEquals(2,result.filterNotNull().size)
        assertEquals(1650L,t.last)
        assertFalse(t.armed)
    }
    @Test fun oppositeAndBoundary() {
        val t = TiltClassifier()
        assertEquals(Outcome.PASSED,t.feed(-55.0,0))
        assertNull(t.feed(0.0,1))
        assertEquals(Outcome.CORRECT,t.feed(52.0,751))
        for (d in -25..25) assertNull(t.feed(d.toDouble(),800))
        assertNull(t.feed(-48.0,1450))
        assertEquals(Outcome.PASSED,t.feed(-48.0,1451))
    }
    @Test fun exhaustion() {
        val g = active("A","B")
        repeat(5) { g.answer(Outcome.CORRECT) }
        assertEquals(5,g.results.size)
        assertEquals(listOf("B","A","B","A","B"),g.results.map { it.card.word })
        assertEquals("A",g.current?.word)
        assertEquals(Phase.IDLE,active().phase)
    }
    @Test fun partyMusicPlayback() {
        for (phase in Phase.entries) {
            for (inGame in listOf(false,true)) {
                val expected = if (inGame && phase == Phase.ACTIVE) .14f else .24f
                assertEquals(expected,partyMusicVolume(true,true,inGame,phase))
                assertNull(partyMusicVolume(false,true,inGame,phase))
                assertNull(partyMusicVolume(true,false,inGame,phase))
            }
        }
    }
    @Test fun pauseAndBackground() {
        val g = active("Cat",duration=10)
        repeat(3) { g.tick() }
        g.pause()
        assertEquals(7,g.remaining)
        assertEquals(Phase.PAUSED,g.phase)
        repeat(5) { g.tick();g.answer(Outcome.PASSED) }
        assertEquals(7,g.remaining)
        assertEquals(0,g.results.size)
        g.resume()
        repeat(7) { g.tick() }
        assertEquals(Phase.SUMMARY,g.phase)
        assertEquals(0,g.remaining)
    }
    @Test fun restarts() {
        repeat(10) {
            val game = GameEngine(listOf(Card("A")),30,it)
            game.start()
            game.pause()
            game.tick()
            game.resume()
            assertEquals(Phase.COUNTDOWN,game.phase)
            assertEquals(3,game.countdown)
            game.answer(Outcome.CORRECT)
            assertEquals(0,game.correctCount)
            game.tick()
            assertEquals(2,game.countdown)
            game.tick()
            assertEquals(1,game.countdown)
            game.tick()
            assertEquals(Phase.ACTIVE,game.phase)
        }
    }
    @Test fun corruptBackupAndImport() {
        val file = temp.newFile()
        file.writeText("{bad json")
        val store = CustomDeckStore(file)
        assertEquals(emptyList<CustomDeck>(),store.load())
        assertEquals(Backup(1,emptyList()),Json.decodeFromString<Backup>(file.readText()))
        store.save(listOf(CustomDeck("Family",listOf("  Pizza  ","","Pizza","Beach"))))
        val family = listOf(CustomDeck("Family",listOf("Pizza","Beach")))
        assertEquals(family,CustomDeckStore(file).load())
        val raw = store.export(family)
        val big = store.save(listOf(CustomDeck("Big",(1..501).map { it.toString() })))
        assertEquals(500,big.single().words.size)
        assertEquals("500",big.single().words.last())
        assertEquals(family,store.restore(raw))
        assertThrows(IllegalArgumentException::class.java) { store.restore("""{"schemaVersion":2,"decks":[]}""") }
        assertEquals(family,store.load())
    }
    @Test fun unlockAndRestore() {
        val features = listOf("animals","food","sports","awkward","movies","music","travel","feelings","space",
            "history", "professions", "inventions", "nature", "festivals", "kitchen", "school", "fantasy", "impressions", "custom","teams","dual")
        val free = Access()
        assertEquals(listOf("animals","food","sports","awkward"),features.filter(free::allows))
        assertFalse(free.reconcile(listOf("unknown")).unlocked)
        val paid = free.reconcile(listOf("com.wqs.passmime.full_unlock"))
        assertEquals(features,features.filter(paid::allows))
        assertTrue(Access().reconcile(listOf(PRODUCT)).unlocked)
        assertFalse(paid.reconcile(emptyList()).unlocked)
    }
    @Test fun offlineRetry() {
        val failed = Access().fetched(null)
        assertEquals("error",failed.message)
        assertNull(failed.price)
        assertFalse(failed.unlocked)
        val retry = failed.fetched("€3,49")
        assertEquals("",retry.message)
        assertEquals("€3,49",retry.price)
        assertFalse(retry.unlocked)
    }
    @Test fun teamsAndTutorial() {
        val board = TeamScoreboard(3)
        listOf(2,3,4,5).forEach(board::record)
        val practice = Practice().pick().answer(Outcome.PASSED)
        assertEquals(2,practice.step)
        assertFalse(practice.got)
        assertEquals(3,practice.answer(Outcome.CORRECT).answer(Outcome.PASSED).step)
        assertEquals(listOf(7,3,4),board.totals)
        assertEquals(1,board.turn)
        assertEquals(listOf(0,0),TeamScoreboard(2).totals)
        assertEquals(listOf(0,0,0,0),TeamScoreboard(4).totals)
    }
    @Test fun reviewBoundaries() {
        val day = ReviewPromptGate.DAY
        assertFalse(ReviewPromptGate.eligible(0,0,3,null))
        assertFalse(ReviewPromptGate.eligible(3*day,0,2,null))
        assertTrue(ReviewPromptGate.eligible(3*day,0,3,null))
        assertFalse(ReviewPromptGate.eligible(33*day-1,0,8,3*day))
        assertTrue(ReviewPromptGate.eligible(33*day,0,8,3*day))
    }
    @Test fun freePlayStartsImmediately() {
        val g = GameEngine(listOf(Card("A")),0,1)
        g.start()
        assertEquals(Phase.ACTIVE,g.phase)
        repeat(600) { g.tick() }
        assertEquals(Phase.ACTIVE,g.phase)
        assertEquals(0,g.remaining)
    }
    @Test fun modes() {
        assertEquals(listOf(30,60,90,0),roundDurations)
        assertEquals(listOf("lightning","classic","extra","kids"),roundDurations.map(::modeKey))
    }
    private fun checkDuration(seconds: Int) {
        val g = active("A",duration=seconds)
        g.endFreePlay()
        assertEquals(seconds,g.remaining)
        repeat(seconds-1) { g.tick() }
        assertEquals(Phase.ACTIVE,g.phase)
        assertEquals(1,g.remaining)
        g.tick()
        g.answer(Outcome.CORRECT)
        assertEquals(Phase.SUMMARY,g.phase)
        assertEquals(0,g.correctCount)
    }
    @Test fun lightning() = checkDuration(30)
    @Test fun classic() = checkDuration(60)
    @Test fun extra() = checkDuration(90)
    @Test fun finalBeats() {
        val g = active("A",duration=11)
        assertFalse(g.lastTen)
        g.tick()
        assertTrue(g.lastTen)
        g.pause()
        assertFalse(g.lastTen)
        g.resume()
        repeat(10) { assertTrue(g.lastTen); g.tick() }
        assertFalse(g.lastTen)
        assertFalse(active("A",duration=0).lastTen)
    }
    @Test fun endFreePlay() {
        val g = active("A",duration=0)
        g.answer(Outcome.CORRECT)
        g.endFreePlay()
        g.endFreePlay()
        g.answer(Outcome.PASSED)
        assertEquals(Phase.SUMMARY,g.phase)
        assertEquals(1,g.correctCount)
        assertEquals(0,g.passCount)
    }
    @Test fun pausedFreePlay() {
        val g = active("A",duration=0)
        g.pause()
        g.answer(Outcome.CORRECT)
        g.endFreePlay()
        g.resume()
        assertEquals(Phase.SUMMARY,g.phase)
        assertTrue(g.results.isEmpty())
        assertEquals(Phase.IDLE,active("A",duration=-1).phase)
    }
    @Test fun forbiddenWords() {
        val d = Json.decodeFromString<Deck>("""{"id":"animals","free":true,"words":[{"en":"Elephant","ar":"فيل","taboo":{"en":["Trunk","Ivory"],"ar":["خرطوم","عاج"]}}]}""")
        assertEquals(listOf(Card("Elephant","فيل")),d.cards("en","ar",false,false))
        assertEquals(listOf(Card("فيل","Elephant",listOf("خرطوم","عاج"))),d.cards("ar","en",true,true))
    }
    @Test fun legacyClues() {
        val d = Json.decodeFromString<Deck>("""{"id":"food","free":true,"words":[{"en":"Pie"},{"en":"Pie · Slice"}]}""")
        assertEquals(listOf(Card("Pie")),d.cards("en","",true,true))
    }
    @Test fun celebrationBoundary() {
        val g = active("A")
        repeat(7) { g.answer(Outcome.CORRECT) }
        g.answer(Outcome.PASSED)
        assertFalse(g.highScore)
        g.answer(Outcome.CORRECT)
        assertTrue(g.highScore)
    }
    @Test fun translations() {
        val json = java.io.File("src/main/assets/decks.json").readText()
        val catalog = Json.decodeFromString<Catalog>(json)
        assertEquals(18,catalog.decks.size)
        assertEquals(11,languages.size)
        assertEquals(listOf("animals","food","sports","awkward"),catalog.decks.filter { it.free }.map { it.id })
        for (deck in catalog.decks) {
            assertEquals(deck.free,Access().allows(deck.id))
            assertTrue(Access(true).allows(deck.id))
            for (lang in languages) {
                val cards = deck.cards(lang,"",false,true)
                assertEquals(120,cards.map { it.word }.distinct().size)
                assertTrue(cards.all { it.taboo.size == 2 && it.word !in it.taboo })
                for (second in languages) {
                    assertTrue(deck.cards(lang,second,false).all { it.subtitle.isNotBlank() && it.taboo.isEmpty() })
                }
            }
        }
        val first = catalog.decks.first()
        assertEquals(Card("Elephant","فيل",listOf("Trunk","Ivory")),first.cards("en","ar",false,true).first())
    }
}
