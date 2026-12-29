"""Checked edits to the staging tree only. Stop on unexpected upstream changes."""
import re
from pathlib import Path

def swap(s,old,new):
    if s.count(old)!=1:
        raise ValueError(old)
    return s.replace(old,new)

def splice(s,a,b,new=''):
    return swap(s,s[s.index(a):s.index(b,s.index(a))],new)

def app_code(s,channel):
    s=splice(s,"import {resume","import {preload")
    s=splice(s,"const app=","let screen=",'/*CHANNEL*/')
    s=splice(s,"function bridge(","function go(")
    s=splice(s,"function shelf(","function tickets(")
    s=splice(s,"function result(","function settings(")
    s=splice(s,"+btn('restore'","let context,",'''+'</div>'+ (host.has('rewardAuthor',9533)?btn('tip','自愿赞赏作者'):'')
}
''')
    s=splice(s,'function shop()', 'function enter(')
    s=splice(s,'    if(personal()&&eligible','    if(personal())read','    finish()\n')
    s=splice(s,'function store(', 'function finishTraining(')
    s=splice(s,"    case 'privacy'", "    case 'cycle'")
    s=splice(s,"    case 'unlock'", "    case 'replay'")
    s=s[:s.index('window.workshopPause=')]+"""
document.addEventListener('visibilitychange',syncPause)
window.addEventListener('pagehide',()=>{nativePaused=true;syncPause()})
window.addEventListener('pageshow',()=>{nativePaused=false;syncPause()})
function resize(){host.layout().then(aim)}
window.addEventListener('resize',resize)
window.addEventListener('orientationchange',resize)
window.render_game_to_text=()=>JSON.stringify({screen,tool,mode:p.mode,stage:job?.stage,id:job?.id,
  progress:p.completedContracts.length,stamps:p.stamps,hints:p.hints,paused,
  targets:screen==='work'?targets(job):[],coordinates:'390x480 top left, right/down'})
boot()
"""
    for old,new in [
      ("eligible,entitlement,product,",""),("import {load,save} from './engine/storage.js'",""),
      ("returnPage='shelf',",""),(",busy=false,notice='',attempt='buy',price=''",""),("storeTimer,",""),
      ("const owned=c=>c.free||p.isPro",""),("Pocket Rewind","复古修复工坊·解压物语"),
      ("(p.isPro?'':'◆ ')+",""),("btn('privacy',t('privacy')+'<span>'+privacy+' ↗</span>','row')+",""),
      ("settings,paywall","settings"),("!p.isPro&&!contracts.find(c=>c.device===v).free?shop():",""),
      ("notice='';go('settings');bridge('price')","go('settings')"),("screen==='paywall'?returnPage:",""),
      ("if(!r.ok)return shop()","if(!r.ok)return go('shelf')"),
      ("job=r.job;","combo=bestRun=mistakes=0;precise='';job=r.job;"),
      ("mail(job.id,true)+","mail(job.id,true)+'<div class=\"quote\"></div>'+shareBar()+"),
      ("primary('certificate',t('cert'))+'</div>'","primary('certificate','预览明信片战报')+'</div>'+reminder"),
      ("(cozy?btn('hint','✧ '+t('hint'),'hint'):'<small>'+t('master')+'</small>')","btn('hint',p.hints?'✧ 精准提示 '+p.hints:cozy?'✧ '+t('hint'):'工匠诊断','hint')"),
      ("if(!['music','audio','haptics'].includes(a))clickSound()", "if(a!=='audio'||p.audio)clickSound()"),
      ("resume(p.audio,p.music);break","resume(p.audio,p.music);if(a==='audio'&&p.audio)sound('click');break"),
      ("app.innerHTML='<section", "keep();app.innerHTML=toolbar()+'<section"),
      ("for(const scene of app.querySelectorAll", """if(screen==='postcard')app.querySelector('.quote').textContent=quote
  if(screen==='work'&&precise)app.querySelector(precise==='gauge'?'.gauge':'[data-action="'+precise+'"]')?.classList.add('marked')
  for(const scene of app.querySelectorAll"""),
      ("app.querySelector('input')","app.querySelector('.result input')"),
      ("Math.max(2,Math.min(3,devicePixelRatio))","Math.min(1.85,devicePixelRatio||1)"),
      ("if(screen==='result')certificate(card,job,messages[p.language],seconds,quiet?1:age)","if(screen==='result')card.getContext('2d').drawImage(report(),0,0)"),
      ("feedback='';hint=false\n  if(type", "feedback='';hint=false;precise=''\n  if(type"),
      ("if(!result.ok){","if(!result.ok){\n    mistakes++;combo=0"),
      ("fx={time:now(),type,target,tool}","bestRun=Math.max(bestRun,++combo);fx={time:now(),type,target,tool}"),
      ("el.setPointerCapture(e.pointerId)","el.setPointerCapture(e.pointerId);sound(tool)"),
      ("clickSound(type==='power'?'fail':type==='part'?tool:type)","if(type!=='part'||!['brush','solder'].includes(tool))clickSound(type==='power'?'fail':type==='part'?tool:type);else if(p.haptics)host.vibrate('medium')"),
      ("collected().at(-1)","collected().slice(-1)[0]"),
      ("switch(a){","if(commands[a])return commands[a](v)\n  switch(a){"),
      ("case 'hint':hint=!hint;focus=pending(job)[0]?.id||'';feedback='';break","case 'hint':return useHint()"),
      ("paused=hidden","paused=hidden;keep()"),
      ("screen=page;draw();window.scrollTo(0,0)","screen=page;draw();app.scrollTop=0"),
      ("input.value;persist();paint()", "input.value;paint()"),
      ("if(artChanged||stroke||fx.turn||fx.type==='screw'&&now()-fx.time<.45||ms-last>32){paint();last=ms}","if(artChanged||screen!=='result'&&(stroke||fx.turn||fx.type==='screw'&&now()-fx.time<.45||ms-last>32)){paint();last=ms}"),
    ]:s=swap(s,old,new)
    return swap(s,'/*CHANNEL*/',channel+'\n')

def stage(root,temp):
    web=root/'web'
    xhs=root/'xhs'
    (temp/'engine').mkdir()
    for name in ['app','deviceRenderer','engine/repairEngine','engine/storage','engine/i18n','engine/stories','engine/contracts']:
        s=(web/(name+'.js')).read_text()
        if name=='app':
            s=app_code(s,(xhs/'channel.js').read_text())
        if name=='deviceRenderer':
            s=swap(s,'const art=','export const art=').replace(",'lock','emblem'",",'emblem'")
            s=swap(s,'globalThis.devicePixelRatio','window.devicePixelRatio')
            s=swap(s,"img.src='assets/'+id+'.png'", "img.src=location.protocol==='file:'&&postcardArt[id]||'assets/'+id+'.png'")
            s=swap(s,'function interior(c,j,cleaned){',"""
// Cache the assembled circuit between actions. Keep the animated cursor and light separate.
let panel
function interior(c,j,cleaned){
  const key=[j.id,j.sandbox,JSON.stringify(j.progress),JSON.stringify(cleaned)].join(':')
  if(!panel||panel.key!==key||panel.inside!==art[j.device+'-inside']?.naturalWidth||
    panel.bare!==art[j.device+'-bare']?.naturalWidth){
    const layer=panel?.layer||document.createElement('canvas')
    layer.width=800;layer.height=740
    const ctx=layer.getContext('2d')
    drawInterior(ctx,j,cleaned)
    panel={layer,key,inside:art[j.device+'-inside']?.naturalWidth,bare:art[j.device+'-bare']?.naturalWidth}
  }
  c.drawImage(panel.layer,0,0)
}
function drawInterior(c,j,cleaned){""")
        if name=='engine/repairEngine':
            s=splice(s,'export const product','const fail=')
            s=splice(s,'export function entitlement','export const inTune')
            s=splice(s,'  if((!c.free','  const faults=').replace('free:false,','')
        if name=='engine/contracts':s=swap(s,'free:i<3,','')
        if name=='engine/storage':
            s=s.replace("language:'en',isPro:false,retryAvailable:false","language:'zh-Hans'").replace("'isPro',",'').replace("'retryAvailable',",'')
        if name=='engine/i18n':
            s=re.sub(r'(?m)^(privacy|restore|unlock|once|more|ads|buy|offline|pending|none|free)\|.*\n','',s)
        (temp/(name+'.js')).write_text(s.replace('assets/','./art/').replace('.png','.webp'))
    for name in ['host','profile','sound','poster']:
        (temp/(name+'.js')).write_text((xhs/(name+'.js')).read_text())
    css=(web/'shop.css').read_text().replace('assets/','./art/').replace('.png','.webp')
    css=re.sub(r'filter:drop-shadow\([^}]*','',css)
    css=css.replace('inset:0','top:0;left:0;right:0;bottom:0').replace('translate:-50% -50%','transform:translate(-50%,-50%)')
    css=css.replace('gap:', 'grid-gap:').replace('overflow-wrap:anywhere','overflow-wrap:break-word')
    return css+'\n'+(xhs/'channel.css').read_text()
