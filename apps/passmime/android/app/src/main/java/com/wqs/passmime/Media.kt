package com.wqs.passmime

import android.animation.ValueAnimator
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.*
import android.hardware.*
import android.media.*
import android.os.*
import androidx.core.content.FileProvider
import kotlinx.serialization.Serializable
import java.io.File
import java.util.Locale
import kotlin.math.asin

fun Context.translated(lang: String): (String) -> String {
    val config = Configuration(resources.configuration).apply { setLocale(Locale.forLanguageTag(lang)) }
    val local = createConfigurationContext(config)
    return { key -> local.getString(labels.getValue(key)) }
}
private val badges = mapOf(
    "animals" to R.drawable.animals,
    "food" to R.drawable.food,
    "sports" to R.drawable.sports,
    "awkward" to R.drawable.awkward,
    "movies" to R.drawable.movies,
    "music" to R.drawable.music,
    "travel" to R.drawable.travel,
    "feelings" to R.drawable.feelings,
    "space" to R.drawable.space,
    "history" to R.drawable.history,
    "professions" to R.drawable.professions,
    "inventions" to R.drawable.inventions,
    "nature" to R.drawable.nature,
    "festivals" to R.drawable.festivals,
    "kitchen" to R.drawable.kitchen,
    "school" to R.drawable.school,
    "fantasy" to R.drawable.fantasy,
    "impressions" to R.drawable.impressions,
    "masks" to R.drawable.masks,
    "star" to R.drawable.star,
    "linen" to R.drawable.linen,
)
fun Context.badge(key: String): Bitmap = requireNotNull(BitmapFactory.decodeResource(resources,badges.getValue(key)))

class Motion(context: Context, sensitivity: Int, private val receive: (Outcome)->Unit) : SensorEventListener {
    private val sensors = requireNotNull(context.getSystemService(SensorManager::class.java))
    private val classifier = TiltClassifier(56.0 - 8*sensitivity)
    private var angle = 0.0
    fun start() {
        val sensor = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY) ?: sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        sensor?.let { sensors.registerListener(this,it,SensorManager.SENSOR_DELAY_GAME) }
    }
    fun stop() = sensors.unregisterListener(this)
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
    override fun onSensorChanged(event: SensorEvent) {
        val z = -event.values[2].toDouble()/SensorManager.GRAVITY_EARTH
        angle += .32*(Math.toDegrees(asin(z.coerceIn(-1.0,1.0)))-angle)
        classifier.feed(angle,event.timestamp/1000000)?.let(receive)
    }
}

class Effects(private val context: Context) {
    private val audio = requireNotNull(context.getSystemService(AudioManager::class.java))
    @Suppress("DEPRECATION")
    private val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    private val pool = SoundPool.Builder().setMaxStreams(4).setAudioAttributes(
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build()
    private val sounds = listOf("tick","win","streak","skip","bell","fanfare").associateWith { key ->
        context.assets.openFd("$key.wav").use { pool.load(it,1) }
    }
    fun play(key: String, sound: Boolean, haptics: Boolean) {
        if (sound && audio.ringerMode == AudioManager.RINGER_MODE_NORMAL) pool.play(sounds.getValue(key),1f,1f,1,0,1f)
        if (haptics) {
            val pulse = if (key == "streak") VibrationEffect.createWaveform(longArrayOf(0,32,55,60),-1)
                else VibrationEffect.createOneShot(if (key=="win") 48L else 24L,VibrationEffect.DEFAULT_AMPLITUDE)
            vibrator.vibrate(pulse)
        }
    }
    private var music: MediaPlayer? = null
    private var musicVolume = 0f
    private var fade: ValueAnimator? = null
    private var closed = false
    fun party(volume: Float?) {
        if (closed) return
        fade?.cancel()
        if (volume == null) {
            music?.takeIf { it.isPlaying }?.pause()
            return
        }
        if (music == null) {
            val player = MediaPlayer()
            try {
                context.assets.openFd("bgm_party.wav").use { player.setDataSource(it) }
                player.isLooping = true
                player.prepare()
                music = player
            } catch (_: Exception) {
                player.release()
                return
            }
        }
        val player = music ?: return
        if (!player.isPlaying) {
            musicVolume = volume
            player.setVolume(volume,volume)
            player.start()
        } else if (musicVolume != volume) {
            fade = ValueAnimator.ofFloat(musicVolume,volume).apply {
                duration = 300L
                addUpdateListener {
                    musicVolume = it.animatedValue as Float
                    player.setVolume(musicVolume,musicVolume)
                }
                start()
            }
        }
    }
    fun silence() {
        party(null)
        pool.autoPause()
        vibrator.cancel()
    }
    fun close() {
        closed = true
        fade?.cancel()
        music?.release()
        music = null
        pool.release()
    }
}

@Serializable data class Score(val deck:String = "animals", val title:String = "", val name:String = "",
                               val good:Int = 0, val passed:Int = 0, val duration:Int = 60, val taboo:Boolean = false) {
    fun mode(l: (String)->String): String {
        val title = l(modeKey(duration))
        return if (duration == 0) title else "$title · $duration " + l("seconds")
    }
}
object ResultCard {
    fun render(context: Context, score: Score, lang: String, hide: Boolean): Bitmap {
        val bitmap = Bitmap.createBitmap(1080,1350,Bitmap.Config.ARGB_8888)
        val c = Canvas(bitmap)
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val l = context.translated(lang)
        c.scale(3f,3f)
        p.shader = LinearGradient(0f,0f,0f,450f,0xffffe2ac.toInt(),0xfffff5df.toInt(),Shader.TileMode.CLAMP)
        c.drawRect(0f,0f,360f,450f,p)
        p.shader = null
        c.save()
        c.translate(180f,156f)
        p.color = 0x39ffffff
        val ray = Path().apply { moveTo(0f,0f); lineTo(-20f,-350f); lineTo(20f,-350f); close() }
        repeat(24) { c.drawPath(ray,p); c.rotate(15f) }
        c.restore()
        fun text(value:String,y:Float,size:Float,color:Int=0xff1f242d.toInt()) {
            p.typeface = Typeface.create("sans-serif-rounded",Typeface.BOLD)
            p.color = color
            p.textSize = size
            p.textAlign = Paint.Align.CENTER
            val width = p.measureText(value)
            if (width > 294f) p.textSize = size*294f/width
            c.drawText(value,180f,y-(p.ascent()+p.descent())/2,p)
        }
        text("Pass & Mime",38f,23f)
        val pieces = intArrayOf(0xffe85d3f.toInt(),0xffe09f1f.toInt(),0xff1e9e63.toInt(),0xff8291e2.toInt())
        repeat(18) { i ->
            val a = (i%9)*Math.PI/8
            val dx = (if(i<9) 1 else -1)*(74+56*kotlin.math.sin(a))
            c.save()
            c.translate(180f+dx.toFloat(),151f+(49*kotlin.math.cos(a)).toFloat())
            c.rotate(i*66f)
            p.color = pieces[i%4]
            if (i%3 == 1) c.drawCircle(0f,0f,3f,p)
            else c.drawRoundRect(-2f,-5f,2f,5f,1.5f,1.5f,p)
            c.restore()
        }
        val star = context.badge("star")
        c.drawBitmap(context.badge(score.deck),null,RectF(84f,54f,276f,246f),p)
        c.drawBitmap(star,null,RectF(47f,191f,96f,240f),p)
        c.drawBitmap(star,null,RectF(264f,127f,313f,176f),p)
        p.color = Color.WHITE
        c.drawRoundRect(20f,244f,340f,392f,27f,27f,p)
        text(if (hide || score.name.isBlank()) l("complete") else score.name,270f,18f,0xffb23820.toInt())
        text("${score.good} / ${score.good+score.passed}",318f,60f)
        val labels = listOf("${score.good} ${l("correct")}","${score.passed} ${l("passed")}")
        labels.forEachIndexed { i, value ->
            val rtl = lang=="ar"
            val left = if ((i==0) != rtl) 50f else 185f
            val badgeX = if(rtl) left+113f else left+10f
            p.color = if(i==0) pieces[2] else pieces[1]
            c.drawCircle(badgeX,366f,10f,p)
            p.color = Color.WHITE
            p.strokeWidth = 2f
            p.strokeCap = Paint.Cap.ROUND
            if(i==0) {
                c.drawLine(badgeX-4,366f,badgeX-1,369f,p)
                c.drawLine(badgeX-1,369f,badgeX+5,363f,p)
            } else c.drawLine(badgeX-4,366f,badgeX+4,366f,p)
            p.color = 0xff1f242d.toInt()
            p.textSize = 15f
            p.textSize *= minOf(1f,99f/p.measureText(value))
            c.drawText(value,left+(if(rtl) 47f else 75f),366f-(p.ascent()+p.descent())/2,p)
        }
        val challenge = if (score.taboo) "  ·  " + l("taboo") else ""
        text("${score.title.ifEmpty { l(score.deck) }}  ·  ${score.mode(l)}$challenge",420f,16f)
        return bitmap
    }
    fun share(context: Context, result: Bitmap) {
        val dir = File(context.cacheDir,"cards").apply { mkdirs() }
        val file = File(dir,"PassMime.png")
        file.outputStream().use { result.compress(Bitmap.CompressFormat.PNG,100,it) }
        val uri = FileProvider.getUriForFile(context,"com.wqs.passmime.share",file)
        context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM,uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        },null))
    }
}