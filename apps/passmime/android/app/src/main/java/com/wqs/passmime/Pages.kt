package com.wqs.passmime

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.*
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts

@Composable fun Hub.Options() {
    Column(Modifier.verticalScroll(rememberScrollState()).padding(bottom=18.dp),
        verticalArrangement=Arrangement.spacedBy(14.dp),horizontalAlignment=Alignment.CenterHorizontally) {
        Heading(custom?.name ?: l(deck.id))
        Badge(art,112)
        RoundPicker()
        Title(Score(duration=duration).mode(LocalLabels.current),16,Coral)
        Row(horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            FilterChip(tilt,{tilt=true;persist()},{Text(l("hybrid"))})
            FilterChip(!tilt,{tilt=false;persist()},{Text(l("tap"))})
        }
        TileBox {
            if(custom==null) {
                SwitchLine("taboo",Icons.Default.Block,taboo) { taboo=it }
                if (taboo) Text(l("taboo_help"))
                if(pro) Language(true) else Line(l("second")+" · Pro",Icons.Default.Lock,Gold,{page=Page.PAYWALL})
                SwitchLine("family",Icons.Default.FamilyRestroom,family) { family=it }
                if(family) SwitchLine("simple",Icons.AutoMirrored.Filled.ShortText,simple) { simple=it }
            }
            if(pro) {
                Title(l("teams"))
                Row(horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                    listOf(0,2,3,4).forEach { n ->
                        FilterChip(teams==n,{teams=n},{Text(if(n==0) l("off") else n.toString())})
                    }
                }
                Line(l("custom"),Icons.Default.AddCircle,Green,{ page=Page.CUSTOM })
            } else {
                listOf("teams","custom").forEach { key -> Line(l(key)+" · Pro",Icons.Default.Lock,Gold,{page=Page.PAYWALL}) }
            }
            if(teams==0) OutlinedTextField(player,{player=it},Modifier.fillMaxWidth(),label={Text(l("player"))},singleLine=true)
        }
        Primary(l("play")) { start() }
    }
}

@Composable fun Hub.Editor() {
    var name by remember { mutableStateOf("") }
    var words by remember { mutableStateOf("") }
    val resolver = activity.contentResolver
    val load = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if(uri != null) runCatching {
            require(pro)
            customs=store.restore(requireNotNull(resolver.openInputStream(uri)).bufferedReader().use { it.readText() })
        }.onFailure { invalid=true }
    }
    val backup = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if(uri != null) runCatching {
            requireNotNull(resolver.openOutputStream(uri)).bufferedWriter().use { it.write(store.export(customs)) }
        }.onFailure { invalid=true }
    }
    Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(14.dp)) {
        Heading(l("custom"))
        customs.forEach { d ->
            TileBox { Line(d.name+" · "+d.words.size,Icons.Default.PlayArrow,Green,{custom=d;page=Page.OPTIONS}) }
        }
        OutlinedTextField(name,{name=it},Modifier.fillMaxWidth(),label={Text(l("name"))},singleLine=true)
        OutlinedTextField(words,{words=it},Modifier.fillMaxWidth(),label={Text(l("words"))},minLines=5,maxLines=12)
        Primary(l("save"),Icons.Default.Add) {
            runCatching {
                require(pro)
                customs=store.save(customs+CustomDeck(name,words.lines()))
                name="";words=""
            }.onFailure { invalid=true }
        }
        Line(l("backup"),Icons.Default.Upload,Green,{backup.launch("PassMime.json")})
        Line(l("load"),Icons.Default.Download,Coral,{load.launch(arrayOf("application/json","text/plain"))})
        if(invalid) Text(l("invalid"),color=Coral)
    }
}

@Composable fun Hub.Settings() {
    fun open(url:String) { activity.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url))) }
    Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(16.dp)) {
        Heading(l("settings"))
        TileBox {
            Language()
            HorizontalDivider()
            val url = "https://bigpump.cc/privacy/"
            Line(l("privacy")+"\n"+url,Icons.Default.FrontHand,Green,{open(url)})
        }
        TileBox {
            SwitchLine("party_music",Icons.Default.MusicNote,partyMusic) { partyMusic=it }
            SwitchLine("reduce_motion",Icons.Default.Accessibility,reduceMotion) { reduceMotion=it }
            SwitchLine("sound",Icons.AutoMirrored.Filled.VolumeUp,sound) { sound=it }
            SwitchLine("haptics",Icons.Default.Vibration,haptics) { haptics=it }
            Line(l("tilt"),Icons.Default.ScreenRotation,Color(0xff33768d)) {
                Text(l(listOf("low","medium","high")[sensitivity]))
            }
            Slider(value=sensitivity.toFloat(),onValueChange={sensitivity=it.toInt();persist()},steps=1,valueRange=0f..2f)
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                Text(l("low")); Text(l("high"))
            }
        }
        TileBox {
            Line(l("replay"),Icons.AutoMirrored.Filled.Help,Color(0xff2980b7),{replay()})
            Line(l("rate"),Icons.Default.Star,Gold,{open("https://play.google.com/store/apps/details?id=com.wqs.passmime")})
        }
        TileBox {
            Line(l("restore"),Icons.Default.Refresh,Coral,{shop.refresh(true)})
            if(shop.access.message!="") Text(l(shop.access.message))
        }
        Title("Pass & Mime",16,modifier=Modifier.fillMaxWidth().padding(16.dp))
    }
}
@Composable fun Hub.Paywall() {
    val access = shop.access
    LaunchedEffect(Unit) { if(access.price==null) shop.refresh() }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(bottom=16.dp),
        horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(13.dp)) {
        Heading("")
        Badge("masks",176)
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Title(l("once"),33)
            Title(l("forever"),33)
            Title(l("ads"),33,Coral)
        }
        TileBox {
            Line(l("catalog"),Icons.Default.GridView)
            Line(l("unlimited"),Icons.Default.AddCircle,Color(0xff8c60d6))
            Line(l("dual"),Icons.Default.Language,Color(0xff3087b1))
            Line(l("teams"),Icons.Default.Groups,Green)
        }
        Text(l("payment"))
        when {
            shop.busy -> CircularProgressIndicator()
            pro -> Title(l("owned"))
            access.price==null || access.message=="error" -> {
                Text(l("error"))
                Primary(l("retry"),Icons.Default.Refresh,"retry") { shop.refresh() }
            }
            else -> Primary(l("buy")+" — "+access.price,null,"buy") { shop.purchase() }
        }
        if (access.message in listOf("none","pending")) Text(l(access.message))
        TextButton(onClick={shop.refresh(true)}) { Title(l("restore"),16,Coral) }
    }
}
@Composable fun Hub.Help() {
    Column(Modifier.verticalScroll(rememberScrollState()),horizontalAlignment=Alignment.CenterHorizontally,
        verticalArrangement=Arrangement.spacedBy(14.dp)) {
        Heading(l("help"))
        Badge("masks",140)
        TileBox {
            Line(l("pick"),Icons.Default.ScreenRotation)
            Line(l("right"),Icons.Default.CheckCircle,Green)
            Line(l("left"),Icons.Default.RemoveCircle,Gold)
        }
        Primary(l("replay"),Icons.Default.Replay,"replay") { replay() }
    }
}
@Composable fun Hub.Guide() {
    val dy = if (animate) {
        val transition = rememberInfiniteTransition(label="guide")
        transition.animateFloat(0f,9f,infiniteRepeatable(tween(580),RepeatMode.Reverse),label="arrow").value
    } else 0f
    Column(Modifier.fillMaxSize().background(Color.Black.copy(alpha=.64f)).verticalScroll(rememberScrollState()).padding(14.dp),
        horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(17.dp)) {
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically) {
                Title("${guide.step} / 3",20,White)
                TextButton(onClick={done()},modifier=Modifier.testTag("skip")) { Title(l("skip"),16,White) }
            }
        }
        Icon(Icons.Default.ArrowDownward,null,Modifier.offset(y=dy.dp).size(40.dp),tint=Gold)
        TileBox(Modifier.border(3.dp,Gold,RoundedCornerShape(22.dp))) {
            val alternate = if(lang=="en") "ar" else "en"
            when(guide.step) {
                1 -> {
                    Title(l("pick"),19)
                    Column(Modifier.fillMaxWidth().testTag("pick").background(Gold.copy(alpha=.13f),RoundedCornerShape(18.dp))
                        .clickable { guide=guide.pick() }.padding(12.dp),horizontalAlignment=Alignment.CenterHorizontally) {
                        Badge("animals",120)
                        Title(l("animals"))
                    }
                    Text(l("second")+" · "+nativeNames[languages.indexOf(alternate)])
                }
                2 -> {
                    Title(l(if(guide.got) "left" else "right"),18)
                    val clue = decks.first().cards(lang,alternate,false)[if(guide.got) 1 else 0]
                    Box(Modifier.fillMaxWidth().height(230.dp),contentAlignment=Alignment.Center) {
                        Clue(clue,true)
                        Zones()
                    }
                }
                3 -> {
                    Title(l("complete"))
                    val result=remember(lang) { ResultCard.render(activity,Score(good=1,passed=1),lang,true) }
                    Image(result.asImageBitmap(),null,Modifier.fillMaxWidth().heightIn(max=350.dp))
                    Primary(l("finish"),Icons.Default.Check,"done") { done() }
                }
            }
        }
    }
}