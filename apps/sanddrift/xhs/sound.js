export function mixer(cfg){
  const music=document.querySelector('#bgm'), pools={}
  let background=document.hidden, started=false, generation=0, touched=false
  music.volume=.72
  let track=-1
  function select(){
    if(cfg.track===track)return
    generation++;started=false;music.pause()
    track=cfg.track
    music.src='./audio/'+(track?'coast':'wind')+'.mp3'
  }
  select()
  function play(a){
    try{return Promise.resolve(a.play())}catch(e){return Promise.reject(e)}
  }
  for(const key of ['tap','sand','clear','aurora','ice','win']){
    pools[key]=(['tap','sand','clear'].includes(key)?[0,1]:[0]).map(()=>{
      const a=document.createElement('audio')
      a.preload='auto'
      a.setAttribute('playsinline','')
      a.src='./audio/'+key+'.mp3'
      document.body.appendChild(a)
      return a
    })
  }
  function unlock(){
    touched=true
    if(background||document.hidden)return
    if(cfg.music&&(!started||music.paused)){
      const current=generation
      play(music).then(()=>{
        if(current===generation)started=!music.paused
      },()=>{if(current===generation)started=false})
    }
    if(cfg.sound){
      Object.values(pools).forEach(pool=>pool.forEach(a=>{
        if(a.ready||a.priming||!a.paused)return
        a.priming=true
        a.muted=true
        play(a).then(()=>{
          a.ready=true
          if(a.priming){a.pause();a.currentTime=0}
        },()=>{}).then(()=>{a.priming=false;a.muted=false})
      }))
    }
  }
  for(const k of ['touchstart','touchend','pointerdown','click','keydown'])
    window.addEventListener(k,unlock,{capture:true,passive:true})
  function playCue(key){
    if(!cfg.sound||background||document.hidden)return
    const p=pools[key], a=p.find(channel=>channel.paused)||p[0]
    p.push(p.splice(p.indexOf(a),1)[0])
    a.priming=false
    a.muted=false
    a.currentTime=0
    play(a).then(()=>{a.ready=true},()=>{a.ready=false})
  }
  function sync(hidden){
    background=hidden;select()
    if(hidden||!cfg.music){generation++;music.pause();started=false}
    if(hidden||!cfg.sound)Object.values(pools).forEach(p=>p.forEach(a=>a.pause()))
    if(!hidden&&touched)unlock()
  }
  return {sync,playCue}
}
