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
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.graphics.*
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.geometry.Size
import kotlin.math.sin
import kotlin.math.cos

@Composable private fun Fit(value:String, limit:Int, height:Dp) {
    BoxWithConstraints(Modifier.fillMaxWidth().heightIn(max=height),contentAlignment=Alignment.Center) {
        val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
        val measure = rememberTextMeasurer()
        val style = remember(value,constraints,limit,measure,rtl) {
            var size = limit
            var current: TextStyle
            do {
                current = TextStyle(fontSize=size.sp,lineHeight=(size*1.24).sp,textAlign=if (rtl) TextAlign.Right else TextAlign.Center,
                    fontWeight=FontWeight.Black,textDirection=TextDirection.Content)
                size -= 2
            } while (size >= 10 && measure.measure(value,current,maxLines=2,constraints=constraints).hasVisualOverflow)
            current
        }
        Text(value,Modifier.fillMaxWidth(),style=style,maxLines=2,overflow=TextOverflow.Ellipsis)
    }
}
@Composable fun Clue(clue:Card,small:Boolean=false) {
    BoxWithConstraints(Modifier.fillMaxWidth().padding(horizontal=if(small) 50.dp else 72.dp),
        contentAlignment=Alignment.Center) {
        val height = if (clue.taboo.size == 2) maxOf(0.dp, maxHeight - 56.dp) else maxHeight
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Fit(clue.word,if(small) 34 else 76,if(clue.subtitle.isBlank()) height else height*.62f)
            if (clue.subtitle.isNotBlank()) Fit(clue.subtitle,if(small) 23 else 32,height*.38f)
            if (clue.taboo.size == 2) {
                Row(Modifier.fillMaxWidth().padding(top=6.dp).testTag("forbidden"),horizontalArrangement=Arrangement.spacedBy(10.dp)) {
                    clue.taboo.forEach { term ->
                        Surface(Modifier.weight(1f),shape=RoundedCornerShape(14.dp),
                            color=Color(0xffbd263e),contentColor=White) {
                            Box(Modifier.height(48.dp).padding(horizontal=10.dp),contentAlignment=Alignment.Center) {
                                Fit(l("forbidden")+" · "+term,21,46.dp)
                            }
                        }
                    }
                }
            }
        }
    }
}
@Composable fun Hub.Zones() {
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(Modifier.fillMaxSize()) {
            listOf(false,true).forEach { good ->
                val color=if(good) Green else Gold
                Box(Modifier.weight(1f).fillMaxHeight().testTag(if(good)"got" else "pass")
                    .clickable { answer(if(good) Outcome.CORRECT else Outcome.PASSED) }.padding(horizontal=4.dp),
                    contentAlignment=if(good) Alignment.CenterEnd else Alignment.CenterStart) {
                    Icon(if(good) Icons.Default.Check else Icons.Default.SkipNext,l(if(good) "correct" else "pass"),
                        Modifier.size(48.dp).background(color.copy(alpha=.15f),CircleShape).padding(11.dp),tint=color)
                }
            }
        }
    }
}
@Composable private fun StreakPill(count:Int,medal:Boolean=false) {
    val label = l(if (medal) "streak" else "on_fire")
    val gradient = Brush.linearGradient(listOf(Color(0xffffdf69),Color(0xffff9963)))
    Row(Modifier.testTag(if (medal) "best-streak" else "live-streak")
        .background(gradient,CircleShape).padding(horizontal=10.dp,vertical=5.dp)
        .clearAndSetSemantics { contentDescription = "$label $count" },
        horizontalArrangement=Arrangement.spacedBy(4.dp),verticalAlignment=Alignment.CenterVertically) {
        Text("🔥",fontSize=16.sp)
        if (medal) Title(label,16,Color(0xff792200))
        Title(count.toString(),16,Color(0xff792200))
    }
}
@Composable private fun CountdownNumber(number:Int,animate:Boolean) {
    val scale = remember(number,animate) { Animatable(if (animate) .64f else 1f) }
    LaunchedEffect(scale) {
        if (animate) scale.animateTo(1f,spring(dampingRatio=.52f,stiffness=340f))
    }
    Title(number.toString(),100,Coral,Modifier.graphicsLayer { scaleX=scale.value; scaleY=scale.value })
}
@Composable fun Hub.Game() {
    Box(Modifier.fillMaxSize(),contentAlignment=Alignment.Center) {
        when (phase) {
            Phase.COUNTDOWN -> Column(horizontalAlignment=Alignment.CenterHorizontally) {
                if(teams!=0) Title(l("team")+" "+(board.turn+1))
                CountdownNumber(clock,animate)
            }
            Phase.ACTIVE -> {
                if (animate && clock in 1..10 && !game.untimed) key(clock) { Heartbeat() }
                Column(Modifier.fillMaxSize(),horizontalAlignment=Alignment.CenterHorizontally) {
                    Row(Modifier.padding(top=5.dp),verticalAlignment=Alignment.CenterVertically) {
                        Surface(onClick={pause()},modifier=Modifier.testTag("pause"),
                            shape=CircleShape,shadowElevation=5.dp) {
                            Row(Modifier.padding(horizontal=11.dp,vertical=6.dp),verticalAlignment=Alignment.CenterVertically,
                                horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                if (game.untimed) Title("∞",26,Coral) else Box(contentAlignment=Alignment.Center) {
                                    CircularProgressIndicator(progress={ clock.toFloat()/duration },modifier=Modifier.size(40.dp),
                                        color=Coral,strokeWidth=3.5.dp,trackColor=Cream)
                                    Title("${clock/60}:${(clock%60).toString().padStart(2,'0')}",13)
                                }
                                Icon(Icons.Default.CheckCircle,null,Modifier.size(18.dp),tint=Green)
                                Title(points.toString(),21)
                                if (streak > 0) StreakPill(streak)
                            }
                        }
                        if (game.untimed) EndButton(Modifier)
                    }
                    Box(Modifier.weight(1f).fillMaxWidth().clipToBounds(),contentAlignment=Alignment.Center) {
                        key(flashId) { AnimatedClue() }
                        Zones()
                    }
                }
                if (animate && flash == Outcome.CORRECT) key(flashId) { PartyShower(false) }
            }
            Phase.PAUSED -> Column(Modifier.widthIn(max=300.dp),horizontalAlignment=Alignment.CenterHorizontally,
                verticalArrangement=Arrangement.spacedBy(17.dp)) {
                Title(l("paused"),30)
                Primary(l("resume"),tag="resume") { game.resume();sync() }
                if (game.untimed) EndButton(Modifier)
                TextButton(onClick={page=Page.HOME}) { Text(l("home")) }
            }
            else -> Unit
        }
    }
}
@Composable fun Hub.Summary() {
    Column(Modifier.fillMaxSize(),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(10.dp)) {
        Heading(l("complete"))
        if (game.bestStreak >= 3) StreakPill(game.bestStreak,medal=true)
        Box(contentAlignment=Alignment.Center) {
            Canvas(Modifier.size(250.dp,97.dp)) {
                repeat(18) { i ->
                    val a=(i%9)*Math.PI/8
                    val x=(if(i<9) 1 else -1)*(60+40*sin(a))
                    val p = center+Offset(x.toFloat()*density,(37*cos(a)).toFloat()*density)
                    drawLine(listOf(Coral,Green,Gold,Color.Blue)[i%4],p,p+Offset(4*density,5*density),3*density,StrokeCap.Round)
                }
            }
            Badge("star",97)
        }
        Surface(shape=CircleShape,shadowElevation=2.dp) {
            Row(Modifier.padding(horizontal=14.dp,vertical=10.dp),verticalAlignment=Alignment.CenterVertically) {
                Icon(Icons.Default.CheckCircle,null,tint=Green)
                Title(" ${score.good} "+l("correct"),18,Green,Modifier.weight(1f))
                Icon(Icons.Default.RemoveCircle,null,tint=Gold)
                Title(" ${score.passed} "+l("passed"),18,Gold,Modifier.weight(1f))
            }
        }
        if(teams!=0) Row(Modifier.fillMaxWidth()) {
            board.totals.forEachIndexed { i,n ->
                Title(l("team")+" ${i+1} · $n",14,if(i==board.turn) Coral else Color.Unspecified,Modifier.weight(1f))
            }
        }
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
            Title(custom?.name ?: l(deck.id),15,modifier=Modifier.weight(1f))
            if (score.taboo) ModeBadge(l("taboo"),Coral)
            ModeBadge(score.mode(LocalLabels.current),Gold)
        }
        Surface(Modifier.weight(1f).fillMaxWidth(),shape=RoundedCornerShape(22.dp),shadowElevation=3.dp) {
            val rows = remember(game) { game.results }
            androidx.compose.foundation.lazy.LazyColumn(Modifier.padding(14.dp)) {
                items(rows.size) { index ->
                    val result = rows[index]
                    val good = result.outcome==Outcome.CORRECT
                    Row(Modifier.fillMaxWidth().heightIn(min=37.dp),verticalAlignment=Alignment.CenterVertically,
                        horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                        Icon(if(good) Icons.Default.CheckCircle else Icons.Default.RemoveCircle,null,Modifier.size(20.dp),
                            tint=if(good) Green else Gold)
                        Text(result.card.word,Modifier.weight(1f),fontWeight=FontWeight.Bold)
                        if(result.card.subtitle.isNotEmpty()) Text(result.card.subtitle,Modifier.weight(1f),
                            style=TextStyle(textDirection=TextDirection.Content,textAlign=TextAlign.End))
                    }
                    HorizontalDivider()
                }
            }
        }
        Primary(l("again"),Icons.Default.Replay,"again") { start(true) }
        TextButton(onClick={previous=Page.SUMMARY;page=Page.SHARE}) {
            Icon(Icons.Default.Share,null); Title(l("share"),16,Coral)
        }
    }
}
@Composable fun Hub.Share() {
    val result=remember(score,lang,hide) { ResultCard.render(activity,score,lang,hide) }
    Column(Modifier.fillMaxSize().padding(bottom=12.dp),horizontalAlignment=Alignment.CenterHorizontally,
        verticalArrangement=Arrangement.spacedBy(16.dp)) {
        Heading(l("preview"),previous)
        Image(result.asImageBitmap(),l("preview"),Modifier.fillMaxWidth().weight(1f))
        Text("1080 × 1350 px")
        TileBox { SwitchLine("hide",Icons.Default.Person,hide) { hide=it } }
        Primary(l("share"),Icons.Default.Share) { ResultCard.share(activity,result) }
    }
}
@Composable private fun RowScope.ModeBadge(value:String,tint:Color) {
    Box(Modifier.weight(1f).background(tint.copy(alpha=.16f),RoundedCornerShape(15.dp)).padding(7.dp)) {
        Fit(value,14,38.dp)
    }
}

@Composable private fun Hub.EndButton(modifier:Modifier) {
    FilledTonalButton(onClick=::endFreePlay,modifier=modifier.padding(6.dp).testTag("end-round")) {
        Text(l("end_round"),maxLines=1,overflow=TextOverflow.Ellipsis)
    }
}

@Composable private fun progress(ms:Int): State<Float> {
    val value = remember { Animatable(0f) }
    LaunchedEffect(Unit) { value.animateTo(1f,tween(ms,easing=LinearEasing)) }
    return value.asState()
}

@Composable private fun Hub.AnimatedClue() {
    val current = card ?: return
    val old = outgoing
    if (!animate || flash == null) {
        Clue(current)
    } else if (flash == Outcome.PASSED && old != null) {
        val t by progress(260)
        val q = (t - .5f)*2
        Box(Modifier.graphicsLayer {
            rotationY = if (q < 0) -88*(1+q) else 85*(1-q)
            translationX = if (q < 0) -170.dp.toPx()*(1+q) else 0f
            cameraDistance = 12*density
        }) { Clue(if (q < 0) old else current) }
    } else {
        val t by progress(480)
        Canvas(Modifier.fillMaxSize()) {
            drawRect(Brush.radialGradient(listOf(Green.copy(alpha=.4f*(1-t)),Color.Transparent),
                radius=size.width*.48f))
        }
        Box(Modifier.graphicsLayer {
            scaleX = 1f + .08f*sin(10*t)*(1-t)*(1-t)
            scaleY = scaleX
        }) { Clue(current) }
    }
}

@Composable private fun Heartbeat() {
    val t by progress(820)
    Canvas(Modifier.fillMaxSize()) {
        repeat(16) { i ->
            drawRect(Coral.copy(alpha=.035f*(1-t)),style=Stroke((i+1)*4.dp.toPx()))
        }
    }
}

@Composable fun PartyShower(stars:Boolean) {
    val t by progress(if (stars) 2400 else 660)
    val palette = listOf(Coral,Green,Color.Magenta,Gold,Color(0xff8855ee),Color.Cyan)
    Canvas(Modifier.fillMaxSize()) {
        if (t >= 1) return@Canvas
        repeat(54) { i ->
            val a = i * 2.39996f
            val speed = .35f + (i%9)*.06f
            val x = if (stars) (i*37%101)/100f + sin(a+7*t)*.04f else .5f + cos(a)*t*speed
            val y = if (stars) (1.4f+speed)*t - (i%7)*.13f else .54f + (sin(a)*speed-.65f)*t + 1.12f*t*t
            val point = Offset(size.width*x,size.height*y)
            val opacity = minOf(1f,(1-t)*4)
            rotate((a+9*t)*57.3f,point) {
                if (stars) {
                    val star = Path()
                    repeat(10) { j ->
                        val angle = j * .6283185f
                        val r = (if (j%2==0) 14 else 6)*density*speed
                        val vertex = point + Offset(r*cos(angle),r*sin(angle))
                        if (j==0) star.moveTo(vertex.x,vertex.y) else star.lineTo(vertex.x,vertex.y)
                    }
                    star.close()
                    drawPath(star,if (i%2==0) Color(0xffffce47) else Color(0xffffa321),alpha=opacity)
                } else {
                    drawRect(palette[i%6],point-Offset(3*density,6*density),Size(6*density,12*density),opacity)
                }
            }
        }
    }
}
