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
        val features = listOf("animals","food","sports","movies","music","travel","feelings","space","custom","teams","dual")
        val free = Access()
        assertEquals(listOf("animals","food","sports"),features.filter(free::allows))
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
}