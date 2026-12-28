package com.wqs.passmime

import java.io.File
import java.io.IOException
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlin.math.abs

const val PRODUCT = "com.wqs.passmime.full_unlock"
val languages = listOf("en","zh-Hans","zh-Hant","ja","ko","de","fr","es","pt-BR","it","ar")
val nativeNames = listOf("English","简体中文","繁體中文","日本語","한국어","Deutsch","Français","Español","Português (Brasil)","Italiano","العربية")

@Serializable data class Catalog(val schemaVersion: Int, val decks: List<Deck>)
@Serializable data class Deck(val id: String, val free: Boolean, val words: List<JsonObject>) {
    fun cards(lang: String, second: String, simple: Boolean, taboo: Boolean = false) =
        words.mapNotNull { row ->
            val text = row[lang]?.jsonPrimitive?.content ?: return@mapNotNull null
            if (simple && " · " in text) return@mapNotNull null
            val forbidden = if (taboo) row["taboo"]?.jsonObject?.get(lang)?.jsonArray
                ?.map { it.jsonPrimitive.content }.orEmpty() else emptyList()
            Card(text, row[second]?.jsonPrimitive?.content.orEmpty(), forbidden)
        }
}
data class Card(val word: String, val subtitle: String = "", val taboo: List<String> = emptyList())
val roundDurations = listOf(30, 60, 90, 0)
fun modeKey(seconds: Int) = when (seconds) {
    0 -> "kids"
    30 -> "lightning"
    90 -> "extra"
    else -> "classic"
}
enum class Phase { IDLE, COUNTDOWN, ACTIVE, PAUSED, SUMMARY }
fun partyMusicVolume(foreground: Boolean, enabled: Boolean, inGame: Boolean, phase: Phase): Float? {
    if (!foreground || !enabled) return null
    return if (inGame && phase == Phase.ACTIVE) .14f else .24f
}
enum class Outcome { CORRECT, PASSED }
data class Answer(val card: Card, val outcome: Outcome)
class GameEngine(cards: List<Card>, duration: Int, private var seed: Int) {
    private val order = cards.filter { it.word.isNotEmpty() }.toMutableList()
    private var cursor = 0
    private var previous = Phase.IDLE
    private val answers = mutableListOf<Answer>()
    val results: List<Answer> get() = answers.toList()
    var remaining = duration.coerceAtLeast(0)
        private set
    var phase = Phase.IDLE
        private set
    var countdown = 3
        private set
    val current get() = order.getOrNull(cursor)
    var correctCount = 0
        private set
    var currentStreak = 0
        private set
    var bestStreak = 0
        private set
    val onStreak get() = currentStreak >= 3
    val untimed = duration == 0
    val lastTen get() = phase == Phase.ACTIVE && remaining in 1..10
    val highScore get() = correctCount >= 8
    val passCount get() = answers.size - correctCount

    init { shuffle() }
    private fun shuffle() {
        for (i in order.lastIndex downTo 1) {
            seed = seed * 1664525 + 1013904223
            val j = ((seed.toLong() and 0xffffffffL) % (i+1)).toInt()
            java.util.Collections.swap(order,i,j)
        }
    }
    fun start() {
        if (phase != Phase.IDLE || order.isEmpty() || (!untimed && remaining == 0)) return
        phase = if (untimed) Phase.ACTIVE else Phase.COUNTDOWN
    }
    fun endFreePlay() {
        if (untimed && (phase == Phase.ACTIVE || phase == Phase.PAUSED)) phase = Phase.SUMMARY
    }
    fun tick() {
        when (phase) {
            Phase.COUNTDOWN -> if (--countdown == 0) phase = Phase.ACTIVE
            Phase.ACTIVE -> if (!untimed && --remaining == 0) phase = Phase.SUMMARY
            else -> Unit
        }
    }
    fun pause() {
        if (phase == Phase.ACTIVE || phase == Phase.COUNTDOWN) {
            previous = phase
            phase = Phase.PAUSED
        }
    }
    fun resume() { if (phase == Phase.PAUSED) phase = previous }
    fun answer(outcome: Outcome) {
        if (phase != Phase.ACTIVE) return
        val card = current ?: return
        if (outcome == Outcome.CORRECT) {
            correctCount++
            currentStreak++
            bestStreak = maxOf(bestStreak,currentStreak)
        } else {
            currentStreak = 0
        }
        answers.add(Answer(card,outcome))
        if (++cursor == order.size) {
            cursor = 0
            shuffle()
            if (order.size > 1 && order.first() == card) java.util.Collections.swap(order,0,1)
        }
    }
}

class TiltClassifier(private val threshold: Double = 48.0, private val cooldown: Long = 700) {
    var armed = true
        private set
    var last: Long? = null
        private set
    fun feed(degrees: Double, ms: Long): Outcome? {
        if (abs(degrees) <= 25) { armed = true; return null }
        if (!armed || !degrees.isFinite() || abs(degrees) < threshold || last?.let { ms-it < cooldown } == true) return null
        armed = false
        last = ms
        return if (degrees > 0) Outcome.CORRECT else Outcome.PASSED
    }
}
class TeamScoreboard(count: Int) {
    private val points = MutableList(if (count in 2..4) count else 0) { 0 }
    val totals get() = points.toList()
    var turn = 0
        private set
    fun record(score: Int) {
        if (points.isEmpty()) return
        points[turn] += score
        turn = (turn+1) % points.size
    }
}
data class Practice(val step: Int = 1, val got: Boolean = false) {
    fun pick() = if (step == 1) Practice(2) else this
    fun answer(move: Outcome) = when {
        step != 2 -> this
        move == Outcome.CORRECT -> copy(got = true)
        got -> copy(step = 3)
        else -> this
    }
}
data class Access(val unlocked: Boolean = false, val price: String? = null, val message: String = "") {
    fun allows(deck: String) = unlocked || deck in listOf("animals","food","sports","awkward")
    fun fetched(local: String?) = copy(price = local, message = if (local == null) "error" else "")
    fun reconcile(ids: List<String>) = copy(unlocked = PRODUCT in ids, message = if (PRODUCT in ids) "owned" else "none")
}
object ReviewPromptGate {
    const val DAY = 86400000L
    fun eligible(now: Long, installed: Long, rounds: Int, last: Long?) =
        now-installed >= 3*DAY && rounds >= 3 && (last == null || now-last >= 30*DAY)
}

@Serializable data class CustomDeck(val name: String, val words: List<String>)
@Serializable data class Backup(val schemaVersion: Int, val decks: List<CustomDeck>)
class CustomDeckStore(private val file: File) {
    private fun normalize(decks: List<CustomDeck>): List<CustomDeck> {
        val seen = mutableSetOf<String>()
        return decks.map { deck ->
            val name = deck.name.trim()
            val words = deck.words.map { it.trim() }.filter { it.isNotEmpty() }.distinctBy { it.lowercase() }.take(500)
            require(name.isNotEmpty() && seen.add(name.lowercase()) && words.isNotEmpty())
            CustomDeck(name,words)
        }
    }
    fun export(decks: List<CustomDeck>) = Json.encodeToString(Backup(1,normalize(decks)))
    private fun decode(raw: String): List<CustomDeck> {
        val data = Json.decodeFromString<Backup>(raw)
        require(data.schemaVersion == 1)
        return normalize(data.decks)
    }
    fun load(): List<CustomDeck> {
        if (!file.exists()) return emptyList()
        val data = file.readText()
        return try { decode(data) } catch (_: IllegalArgumentException) { save(emptyList()) }
    }
    fun save(decks: List<CustomDeck>): List<CustomDeck> {
        val raw = export(decks)
        val temp = File.createTempFile("passmime",".tmp",file.parentFile)
        try {
            temp.outputStream().use { it.write(raw.toByteArray()); it.fd.sync() }
            Files.move(temp.toPath(),file.toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING)
        } finally { temp.delete() }
        return decode(raw)
    }
    fun restore(raw: String) = save(decode(raw))
}