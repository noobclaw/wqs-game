package com.wqs.passmime

import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*

val Coral = Color(0xffE85D3F)
val Green = Color(0xff1E9E63)
val Gold = Color(0xffE09F1F)
val Ink = Color(0xff1F242D)
val Cream = Color(0xffFBF7F0)
val Espresso = Color(0xff1B1917)
val White = Color.White
val Panel = Color(0xff302d29)
val glows = listOf(0xffffe7bd,0xffffe0ce,0xffffdac8,0xffffdadb,0xffe2defc,0xffeddcff,0xffd6edfe,0xffffeac2,0xffd4f1f8,
    0xffffeec9,0xffbdf6ef,0xffffefb5,0xffc7edff,0xffffdbca,0xffffdadc,0xffd8e0ff,0xffecd6ff,0xffbcedfa).map { Color(it) }
val LocalLabels = staticCompositionLocalOf<(String)->String> { error("Missing language") }
@Composable fun l(key:String) = LocalLabels.current(key)

@Composable fun Title(text:String, size:Int=18, color:Color=Color.Unspecified, modifier:Modifier=Modifier) {
    Text(text,modifier,color=color,fontSize=size.sp,lineHeight=(size*1.24).sp,fontWeight=FontWeight.ExtraBold,
        fontFamily=FontFamily.SansSerif,textAlign=TextAlign.Center)
}
@Composable fun Modifier.linen(): Modifier {
    val context = LocalContext.current
    val tile = remember { context.badge("linen").asImageBitmap() }
    return drawBehind {
        val side = 128.dp.roundToPx()
        for (x in 0..size.width.toInt() step side) {
            for (y in 0..size.height.toInt() step side)
                drawImage(tile,dstOffset=IntOffset(x,y),dstSize=IntSize(side,side))
        }
    }
}
@Composable fun Badge(key:String, size:Int) {
    val context = LocalContext.current
    val image = remember(key) { context.badge(key).asImageBitmap() }
    Image(image,null,Modifier.size(size.dp))
}
@Composable fun TileBox(modifier:Modifier=Modifier, content:@Composable ColumnScope.()->Unit) {
    Surface(modifier.fillMaxWidth(),shape=RoundedCornerShape(22.dp),shadowElevation=3.dp) {
        Column(Modifier.padding(16.dp),verticalArrangement=Arrangement.spacedBy(9.dp),content=content)
    }
}
@Composable fun Primary(text:String, image:ImageVector?=Icons.Default.PlayArrow, tag:String="play", action:()->Unit) {
    Button(onClick=action,modifier=Modifier.fillMaxWidth().heightIn(min=56.dp).testTag(tag),
        shape=CircleShape,colors=ButtonDefaults.buttonColors(containerColor=Coral,contentColor=White),
        elevation=ButtonDefaults.buttonElevation(defaultElevation=5.dp)) {
        if (image != null) { Icon(image,null); Spacer(Modifier.width(7.dp)) }
        Title(text,19,White)
    }
}
@Composable fun CircleIcon(image:ImageVector, tag:String, click:()->Unit) {
    Surface(onClick=click,modifier=Modifier.size(44.dp).testTag(tag),shape=CircleShape,shadowElevation=3.dp) {
        Box(contentAlignment=Alignment.Center) { Icon(image,tag,Modifier.size(21.dp)) }
    }
}
@Composable fun Hub.Heading(title:String, back:Page=Page.HOME) {
    Row(Modifier.fillMaxWidth().padding(vertical=9.dp),verticalAlignment=Alignment.CenterVertically) {
        Box(Modifier.weight(1f)) { Title(title,27) }
        CircleIcon(Icons.Default.Close,"close") { page = back }
    }
}
@Composable fun Line(text:String, image:ImageVector, color:Color=Coral, click:(()->Unit)?=null, end:@Composable ()->Unit={}) {
    Row(Modifier.fillMaxWidth().heightIn(min=48.dp).then(if (click==null) Modifier else Modifier.clickable(onClick=click)),
        verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
        Icon(image,null,Modifier.size(34.dp).background(color.copy(alpha=.12f),CircleShape).padding(7.dp),tint=color)
        Text(text,Modifier.weight(1f),fontWeight=FontWeight.Bold)
        end()
    }
}
@Composable fun Hub.SwitchLine(key:String, image:ImageVector, value:Boolean, set:(Boolean)->Unit) {
    Line(l(key),image,Green) { Switch(value,onCheckedChange={ set(it); persist() },modifier=Modifier.testTag(key)) }
}
@Composable fun Hub.Language(secondary:Boolean=false) {
    var expanded by remember { mutableStateOf(false) }
    val current = if (secondary) second else lang
    val key = if (secondary) "second" else "language"
    Box(Modifier.testTag(key)) {
        Line(l(key),Icons.Default.Language,Color(0xff3087b1),{ expanded=true }) {
            Text(if (current.isBlank()) l("off") else nativeNames[languages.indexOf(current)],fontSize=14.sp)
        }
        DropdownMenu(expanded,onDismissRequest={expanded=false}) {
            if (secondary) DropdownMenuItem(text={Text(l("off"))},onClick={second="";persist();expanded=false})
            nativeNames.forEachIndexed { i,name ->
                DropdownMenuItem(text={Text(name)},onClick={
                    if (secondary) second=languages[i] else lang=languages[i]
                    persist()
                    expanded=false
                })
            }
        }
    }
}
@Composable fun Hub.Home() {
    Column(Modifier.fillMaxSize().padding(bottom=12.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
        Row(Modifier.padding(top=8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)) {
            Box(Modifier.weight(1f)) { Title("Pass & Mime",30) }
            CircleIcon(Icons.Default.QuestionMark,"help") { page=Page.HELP }
            CircleIcon(Icons.Default.Settings,"settings") { page=Page.SETTINGS }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
                Box(Modifier.weight(1f)) { Title(l("choose"),17) }
                Surface(onClick={page=if (pro) Page.CUSTOM else Page.PAYWALL},shape=CircleShape,
                    color=Color(0xffffe3d8),modifier=Modifier.widthIn(max=190.dp)) {
                    Row(Modifier.padding(horizontal=9.dp,vertical=7.dp),verticalAlignment=Alignment.CenterVertically) {
                        Icon(if(pro) Icons.Default.Add else Icons.Default.Lock,null,Modifier.size(14.dp),tint=Color(0xffb23820))
                        Title(if(pro) l("custom") else " "+listOfNotNull(shop.access.price,l("unlock")).joinToString(" "),13,Color(0xffb23820))
                    }
                }
            }
            val subtitle = if (pro && second!="") second else if (lang=="zh-Hans") "en" else "zh-Hans"
            val sub = remember(subtitle) { activity.translated(subtitle) }
            repeat(decks.size / 2) { row ->
                Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    repeat(2) { col ->
                        val index = 2*row+col
                        val d = decks[index]
                        Surface(onClick={
                            if(shop.access.allows(d.id)) { deck=d;custom=null;page=Page.OPTIONS }
                            else page=Page.PAYWALL
                        },modifier=Modifier.weight(1f).testTag("deck-"+d.id),shape=RoundedCornerShape(21.dp),shadowElevation=3.dp) {
                            val glow = glows[index].copy(alpha=if (isSystemInDarkTheme()) .3f else .93f)
                            Box(Modifier.fillMaxWidth().heightIn(min=132.dp).drawGlow(glow)) {
                                Column(Modifier.fillMaxWidth().padding(bottom=5.dp),horizontalAlignment=Alignment.CenterHorizontally) {
                                    Badge(d.id,83)
                                    Title(l(d.id),18)
                                    Text(sub(d.id),fontSize=12.sp,lineHeight=16.sp,color=LocalContentColor.current.copy(alpha=.68f))
                                }
                                if (!pro) {
                                    Row(Modifier.padding(9.dp).background(if(d.free) Color(0xffe2f5e9) else Color(0xfff3f0ee),CircleShape)
                                        .padding(horizontal=6.dp,vertical=2.dp),verticalAlignment=Alignment.CenterVertically) {
                                        if(!d.free) Icon(Icons.Default.Lock,null,Modifier.size(10.dp),tint=Ink)
                                        Title(if(d.free) l("free").uppercase() else "Pro",10,if(d.free) Color(0xff11724d) else Ink)
                                    }
                                }
                            }
                        }
                    }
                }
            }
            best?.let { record ->
                Line(l("best")+" · "+record.good,Icons.Default.Share,Green,{ previous=Page.HOME;score=record;page=Page.SHARE })
            }
        }
        RoundPicker()
        Primary(l("quick"),tag="quick") { deck=decks.first();custom=null;teams=0;start() }
    }
}
private fun Modifier.drawGlow(color:Color) = drawBehind {
    drawRect(Brush.radialGradient(listOf(color,Color.Transparent),center=androidx.compose.ui.geometry.Offset(size.width/2,40.dp.toPx()),radius=78.dp.toPx()))
}

@Composable fun Hub.RoundPicker() {
    Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(6.dp)) {
        roundDurations.forEach { seconds ->
            val label = Score(duration=seconds).mode(LocalLabels.current)
            FilterChip(duration == seconds,{ duration = seconds; persist() },{
                Text(if (seconds == 0) "∞" else seconds.toString(),
                    Modifier.fillMaxWidth(),textAlign=TextAlign.Center)
            },Modifier.weight(1f).semantics { contentDescription = label }.testTag("duration-$seconds"))
        }
    }
}
