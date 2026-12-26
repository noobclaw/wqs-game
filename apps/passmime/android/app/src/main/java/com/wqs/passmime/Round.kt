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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.style.*
import androidx.compose.ui.unit.*
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.geometry.Offset
import kotlin.math.sin
import kotlin.math.cos

@Composable private fun Fit(value:String, limit:Int, height:Dp) {
    BoxWithConstraints(Modifier.fillMaxWidth().heightIn(max=height),contentAlignment=Alignment.Center) {
        val measure = rememberTextMeasurer()
        val style = remember(value,constraints,limit,measure) {
            var size = limit
            var current: TextStyle
            do {
                current = TextStyle(fontSize=size.sp,lineHeight=(size*1.24).sp,textAlign=TextAlign.Center,
                    fontWeight=FontWeight.Black,textDirection=TextDirection.Content)
                size -= 2
            } while (size >= 10 && measure.measure(value,current,maxLines=2,constraints=constraints).hasVisualOverflow)
            current
        }
        Text(value,style=style,maxLines=2,overflow=TextOverflow.Ellipsis)
    }
}
@Composable fun Clue(clue:Card,small:Boolean=false) {
    BoxWithConstraints(Modifier.fillMaxWidth().padding(horizontal=if(small) 50.dp else 72.dp),
        contentAlignment=Alignment.Center) {
        val height = maxHeight
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Fit(clue.word,if(small) 34 else 76,if(clue.subtitle.isBlank()) height else height*.62f)
            if (clue.subtitle.isNotBlank()) Fit(clue.subtitle,if(small) 23 else 32,height*.38f)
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
@Composable fun Hub.Game() {
    Box(Modifier.fillMaxSize(),contentAlignment=Alignment.Center) {
        when (phase) {
            Phase.COUNTDOWN -> Column(horizontalAlignment=Alignment.CenterHorizontally) {
                if(teams!=0) Title(l("team")+" "+(board.turn+1))
                Title(clock.toString(),100,Coral)
            }
            Phase.ACTIVE -> {
                Box(Modifier.fillMaxSize().padding(top=66.dp,bottom=12.dp),contentAlignment=Alignment.Center) {
                    card?.let { Clue(it) }
                }
                Zones()
                Surface(onClick={pause()},modifier=Modifier.align(Alignment.TopCenter).padding(top=5.dp).testTag("pause"),
                    shape=CircleShape,shadowElevation=5.dp) {
                    Row(Modifier.padding(horizontal=11.dp,vertical=6.dp),verticalAlignment=Alignment.CenterVertically,
                        horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                        Box(contentAlignment=Alignment.Center) {
                            CircularProgressIndicator(progress={ clock.toFloat()/duration },modifier=Modifier.size(40.dp),
                                color=Coral,strokeWidth=3.5.dp,trackColor=Cream)
                            Title("${clock/60}:${(clock%60).toString().padStart(2,'0')}",13)
                        }
                        Icon(Icons.Default.CheckCircle,null,Modifier.size(18.dp),tint=Green)
                        Title(points.toString(),21)
                    }
                }
            }
            Phase.PAUSED -> Column(Modifier.widthIn(max=300.dp),horizontalAlignment=Alignment.CenterHorizontally,
                verticalArrangement=Arrangement.spacedBy(17.dp)) {
                Title(l("paused"),30)
                Primary(l("resume"),tag="resume") { game.resume();sync() }
                TextButton(onClick={page=Page.HOME}) { Text(l("home")) }
            }
            else -> Unit
        }
    }
}
@Composable fun Hub.Summary() {
    Column(Modifier.fillMaxSize(),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(10.dp)) {
        Heading(l("complete"))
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
            Title(custom?.name ?: l(deck.id))
            Text("$duration "+l("seconds"))
        }
        Surface(Modifier.weight(1f).fillMaxWidth(),shape=RoundedCornerShape(22.dp),shadowElevation=3.dp) {
            Column(Modifier.verticalScroll(rememberScrollState()).padding(14.dp)) {
                game.results.forEach { result ->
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
        Primary(l("again"),Icons.Default.Replay) { start(true) }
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