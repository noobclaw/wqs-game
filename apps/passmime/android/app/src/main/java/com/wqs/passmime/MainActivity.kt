package com.wqs.passmime

import android.content.pm.ActivityInfo
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.google.android.play.core.review.ReviewManagerFactory
import kotlinx.coroutines.delay
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import kotlin.random.Random

enum class Page { HOME, OPTIONS, CUSTOM, SETTINGS, PAYWALL, HELP, GUIDE, GAME, SUMMARY, SHARE }
class MainActivity : ComponentActivity() {
    private lateinit var hub: Hub
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        hub = Hub(this)
        setContent { hub.Root() }
    }
    override fun onResume() {
        super.onResume()
        hub.systemMotion = android.animation.ValueAnimator.areAnimatorsEnabled()
        hub.foreground = true
        hub.updateMusic()
        hub.shop.refresh()
    }
    override fun onPause() {
        hub.foreground = false
        hub.pause()
        hub.fx.silence()
        super.onPause()
    }
    override fun onDestroy() {
        hub.shop.close()
        hub.fx.close()
        super.onDestroy()
    }
}

class Hub(val activity: MainActivity) {
    val shop = Shop(activity)
    val fx = Effects(activity)
    val prefs = activity.getSharedPreferences("options",0)
    val store = CustomDeckStore(File(activity.filesDir,"custom.json"))
    var invalid by mutableStateOf(false)
    var customs by mutableStateOf(runCatching { store.load() }.getOrElse { invalid = true; emptyList() })
    val decks = activity.assets.open("decks.json").bufferedReader().use { Json.decodeFromString<Catalog>(it.readText()).decks }
    var page by mutableStateOf(if (prefs.getBoolean("completed",false)) Page.HOME else Page.GUIDE)
    var guide by mutableStateOf(Practice())
    var deck by mutableStateOf(decks.first())
    var custom by mutableStateOf<CustomDeck?>(null)
    val pro get() = shop.access.unlocked
    val art get() = if (custom == null) deck.id else "masks"
    private val locale = activity.resources.configuration.locales[0]
    private val preferred = when(locale.language) {
        "zh" -> if (locale.script == "Hant" || locale.country in listOf("TW","HK","MO")) "zh-Hant" else "zh-Hans"
        "pt" -> "pt-BR"
        else -> locale.language.takeIf { it in languages } ?: "en"
    }
    var lang by mutableStateOf(prefs.getString("lang",preferred)!!)
    var second by mutableStateOf(prefs.getString("second","")!!)
    var duration by mutableIntStateOf(prefs.getInt("duration",60))
    var taboo by mutableStateOf(prefs.getBoolean("taboo",false))
    var partyMusic by mutableStateOf(prefs.getBoolean("partyMusicOn",true))
    var reduceMotion by mutableStateOf(prefs.getBoolean("reduceMotion",false))
    var systemMotion by mutableStateOf(true)
    val animate get() = !reduceMotion && systemMotion
    var outgoing by mutableStateOf<Card?>(null)
    var tilt by mutableStateOf(prefs.getBoolean("tilt",true))
    var sensitivity by mutableIntStateOf(prefs.getInt("sensitivity",1))
    var sound by mutableStateOf(prefs.getBoolean("sound",true))
    var haptics by mutableStateOf(prefs.getBoolean("haptics",true))
    var family by mutableStateOf(prefs.getBoolean("family",true))
    var simple by mutableStateOf(prefs.getBoolean("simple",false))
    var hide by mutableStateOf(prefs.getBoolean("hide",false))
    var teams by mutableIntStateOf(0)
    var player by mutableStateOf("")
    var board = TeamScoreboard(0)
    var score by mutableStateOf(Score())
    var best by mutableStateOf(prefs.getString("best",null)?.let { Json.decodeFromString<Score>(it) })
    var previous = Page.HOME
    var game by mutableStateOf(GameEngine(emptyList(),0,0))
    var phase by mutableStateOf(Phase.IDLE)
    var clock by mutableIntStateOf(0)
    var card by mutableStateOf<Card?>(null)
    var streak by mutableIntStateOf(0)
    var points by mutableIntStateOf(0)
    var flash by mutableStateOf<Outcome?>(null)
    var flashId by mutableIntStateOf(0)
    var foreground by mutableStateOf(false)
    private val installed = prefs.getLong("installed",System.currentTimeMillis())
    init { prefs.edit().putLong("installed",installed).apply() }

    fun persist() {
        prefs.edit().putString("lang",lang).putString("second",second).putInt("duration",duration)
            .putInt("sensitivity",sensitivity).putBoolean("sound",sound).putBoolean("haptics",haptics)
            .putBoolean("taboo",taboo).putBoolean("reduceMotion",reduceMotion).putBoolean("partyMusicOn",partyMusic)
            .putBoolean("tilt",tilt).putBoolean("family",family).putBoolean("simple",simple).putBoolean("hide",hide).apply()
    }
    fun play(effect: String) = fx.play(effect,sound,haptics)
    fun updateMusic() {
        fx.party(partyMusicVolume(foreground,partyMusic,page == Page.GAME,phase))
    }
    fun done() { prefs.edit().putBoolean("completed",true).apply(); page = Page.HOME }
    fun replay() { guide = Practice(); page = Page.GUIDE }
    fun start(again: Boolean = false) {
        if (!shop.access.allows(if (custom == null) deck.id else "custom")) { page = Page.PAYWALL; return }
        if (!pro) teams = 0
        if (!again || !pro) board = TeamScoreboard(teams)
        val cards = custom?.words?.map { Card(it) } ?: deck.cards(lang,if (pro) second else "",family && simple,taboo)
        game = GameEngine(cards,duration,Random.nextInt()).apply { start() }
        flash = null
        sync()
        page = Page.GAME
        if (!game.untimed) play("tick")
    }
    fun sync() {
        phase = game.phase
        clock = if (phase == Phase.COUNTDOWN) game.countdown else game.remaining
        points = game.correctCount
        streak = if (game.onStreak) game.currentStreak else 0
        card = game.current
    }
    fun pause() {
        if (page == Page.GAME) { game.pause(); sync() }
    }
    fun answer(result: Outcome) {
        if (!foreground) return
        if (page == Page.GUIDE && guide.step == 2) guide = guide.answer(result)
        else if (page == Page.GAME && phase == Phase.ACTIVE) {
            outgoing = card
            game.answer(result)
            sync()
        } else return
        flash = result
        flashId++
        play(when {
            result == Outcome.PASSED -> "skip"
            page == Page.GAME && game.onStreak -> "streak"
            else -> "win"
        })
    }
    fun endFreePlay() {
        game.endFreePlay()
        sync()
        if (phase == Phase.SUMMARY) finish()
    }
    fun finish() {
        if (page != Page.GAME || phase != Phase.SUMMARY) return
        play(if (game.highScore) "fanfare" else "bell")
        val name = if (teams == 0) player else activity.translated(lang)("team")+" "+(board.turn+1)
        score = Score(art,custom?.name.orEmpty(),name,points,game.passCount,duration,taboo && custom == null)
        board.record(points)
        if (points > (best?.good ?: -1)) {
            best = score
            prefs.edit().putString("best",Json.encodeToString(score)).apply()
        }
        page = Page.SUMMARY
        val rounds = prefs.getInt("rounds",0)+1
        prefs.edit().putInt("rounds",rounds).apply()
        val now = System.currentTimeMillis()
        if (ReviewPromptGate.eligible(now,installed,rounds,prefs.getLong("last",0L).takeIf { it != 0L })) {
            val manager = ReviewManagerFactory.create(activity)
            manager.requestReviewFlow().addOnSuccessListener { info ->
                if (foreground && page == Page.SUMMARY) {
                    prefs.edit().putLong("last",System.currentTimeMillis()).apply()
                    manager.launchReviewFlow(activity,info)
                }
            }
        }
    }
}

@Composable fun Hub.Root() {
    val dark = isSystemInDarkTheme()
    val l = remember(lang) { activity.translated(lang) }
    val playing = page == Page.GAME
    LaunchedEffect(playing) {
        activity.requestedOrientation = if (playing) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            else ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT
    }
    LaunchedEffect(game,playing,phase == Phase.PAUSED) {
        var next = SystemClock.elapsedRealtime()
        while (!game.untimed && page == Page.GAME && phase in listOf(Phase.COUNTDOWN,Phase.ACTIVE)) {
            next += 1000
            delay((next-SystemClock.elapsedRealtime()).coerceAtLeast(1))
            if (foreground && page == Page.GAME) {
                game.tick()
                sync()
                if (phase == Phase.COUNTDOWN || game.lastTen) play("tick")
                if (phase == Phase.SUMMARY) finish()
            }
        }
    }
    LaunchedEffect(flashId) { delay(670); flash = null; outgoing = null }
    LaunchedEffect(partyMusic,playing,phase) { updateMusic() }
    val listening = foreground && ((playing && phase==Phase.ACTIVE && tilt) || (page==Page.GUIDE && guide.step==2))
    DisposableEffect(listening,sensitivity) {
        val motion = if (listening) Motion(activity,sensitivity,::answer).also { it.start() } else null
        onDispose { motion?.stop() }
    }
    BackHandler(page != Page.HOME) {
        when {
            playing && phase != Phase.PAUSED -> pause()
            page == Page.GUIDE -> done()
            page == Page.SHARE -> page = previous
            else -> page = Page.HOME
        }
    }
    MaterialTheme(colorScheme = if (dark) darkColorScheme(primary=Coral,background=Espresso,surface=Panel)
        else lightColorScheme(primary=Coral,background=Cream,surface=White,onBackground=Ink,onSurface=Ink)) {
        CompositionLocalProvider(LocalLayoutDirection provides if (lang=="ar") LayoutDirection.Rtl else LayoutDirection.Ltr,
            LocalLabels provides l) {
            Surface(Modifier.fillMaxSize(),color = MaterialTheme.colorScheme.background) {
                Column(Modifier.linen().safeDrawingPadding().padding(horizontal=if (playing) 0.dp else 18.dp),
                    horizontalAlignment=androidx.compose.ui.Alignment.CenterHorizontally) {
                    when(page) {
                        Page.HOME -> Home()
                        Page.OPTIONS -> Options()
                        Page.CUSTOM -> Editor()
                        Page.SETTINGS -> Settings()
                        Page.PAYWALL -> Paywall()
                        Page.HELP -> Help()
                        Page.GUIDE -> Guide()
                        Page.GAME -> Game()
                        Page.SUMMARY -> Box(Modifier.fillMaxSize()) {
                            Summary()
                            if (animate && game.highScore) PartyShower(true)
                        }
                        Page.SHARE -> Share()
                    }
                }
            }
        }
    }
}