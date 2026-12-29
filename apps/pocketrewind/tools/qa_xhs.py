"""Playwright mobile harness. No remote services. Run full suite against audited bytes."""
import base64, hashlib, json, struct, zipfile
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright
from build_xhs import ROOT,OUT,ZIP,DIST,run,check

SHOTS=DIST/'qa-shots'
SHOTS.mkdir(exist_ok=True)
mock=Path(__file__).with_name('mock.js').read_text()
contracts=json.loads(run('node','--input-type=module','-e',"""import {contracts} from './web/engine/contracts.js';console.log(JSON.stringify(contracts))"""))
errors=[]
metrics={}
fresh={'schemaVersion':2,'completedContracts':[],'trained':True}
def dim(data):
    assert data[:4]==b'\x89PNG'
    return struct.unpack('>II',data[16:24])
def launch(**cfg):
    global pg,js,wait,loc
    if browser.contexts:
        for context in browser.contexts:context.close()
    pg=browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,device_scale_factor=1)
    pg.set_default_timeout(3600)
    pg.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    pg.on('console',lambda m:errors.append(m.text[:250]) if m.type in ('error','warning') else None)
    pg.on('request',lambda r:errors.append(r.url) if not r.url.startswith(('file:','data:')) else None)
    pg.on('requestfailed',lambda r:errors.append(r.url[:100]))
    pg.add_init_script(mock+'('+json.dumps(cfg)+')')
    pg.context.set_offline(True)
    js,wait,loc=pg.evaluate,pg.wait_for_timeout,pg.locator
    pg.goto((OUT/'index.html').as_uri())
    pg.wait_for_selector('main[data-screen]')
    assert not errors,errors
def sel(key):return loc('[data-action="'+key+'"]:visible').last
def click(*keys):
    for k in keys:sel(k).click()
def shot(name):
    wait(420)
    assert not errors,errors
    data=pg.screenshot(path=SHOTS/(name+'.png'))
    assert dim(data)==(390,844)
def state():return json.loads(js('render_game_to_text()'))
def visible(name):assert state()['screen']==name,state()
def saved():return js('storage')
def count(k):return js('k=>seen(k).length',k)
def last(k):return js('k=>seen(k).slice(-1)[0].arg',k)
def close():click('dismiss')
def body():return loc('body').inner_text()
def no_clip():
    assert js('document.documentElement.scrollWidth<=innerWidth && document.querySelector("main").scrollWidth<=innerWidth+1')
def aligned():
    box=loc('.aim i').bounding_box()
    assert abs(box['x']+box['width']/2-js('innerWidth-78'))<1 and abs(box['y']+box['height']/2-36)<1
    assert js('getComputedStyle(document.querySelector(".aim")).pointerEvents')=='none'
def return_gift(duration,visibility=False):
    js("visibility(true)" if visibility else "window.dispatchEvent(new Event('blur'))")
    js('n=>tick(n)',duration)
    js("visibility(false)" if visibility else "window.dispatchEvent(new Event('focus'))")
    wait(60)
def code(value):
    loc('#redeem input').fill(value)
    click('redeem')
def verify_art():
    files=sorted(f.name for f in (OUT/'art').glob('*.webp'))
    assert len(files)==64
    sizes=js("""files=>Promise.all(files.map(async file=>{const im=new Image();im.src='./art/'+file;await im.decode();return Math.max(im.naturalWidth,im.naturalHeight)}))""",files)
    assert all(0<n<=1024 for n in sizes)
    assert loc('.device img').count()==10 and js('[...document.images].every(i=>i.naturalWidth>0)')
    assert js('document.documentElement.lang')=='zh-Hans'
    assert len(contracts)==30
    metrics['assets']={'decoded':len(sizes),'max':max(sizes)}
def prepare(c,first=False):
    click('device:'+c['device'])
    assert loc('.ticket').count()==3
    if first:shot('02-tickets')
    click('job:'+c['id'])
    if first:
        visible('coach');click('practice:screw','practice:fuse','practice:power','skip')
    visible('letter')
    if first:shot('03-letter')
    click('begin')
    visible('work')
def strip(fast=False):
    click('power')
    if not fast:wait(1130)
    click('tool:screwdriver')
    for i in range(4):click('screw:'+str(i))
    click('cover')
def repair(c,first=False):
    strip(not first)
    if first:
        click('inspect','part:head','inspect','tool:solder')
        shot('04-bench')
        no_clip()
        assert js("document.querySelector('.work header').getBoundingClientRect().top>=document.querySelector('nav').getBoundingClientRect().bottom")
        assert js("document.querySelector('#bench').width*document.querySelector('#bench').height")<2000000
        metrics['frame_ms']=js("""()=>new Promise(resolve=>{const a=[];let prev;function f(n){if(prev)a.push(n-prev);prev=n;if(a.length<45)requestAnimationFrame(f);else{a.sort((a,b)=>a-b);resolve({p50:a[22],p95:a[42]})}}requestAnimationFrame(f)})""")
    for f in c['faults']:
        for tool in f['tools']:
            click('tool:'+tool)
            part='part:'+f['id']
            if tool in ['brush','solder']:
                b=sel(part).bounding_box()
                x,y=b['x']+b['width']/2,b['y']+b['height']/2
                pg.mouse.move(x,y);pg.mouse.down()
                if tool=='brush':
                    for off in [-30,30,-30,30]:pg.mouse.move(x+off,y,steps=3)
                else:wait(725)
                pg.mouse.up()
            else:click(part)
    if c.get('calibration'):
        assert state()['stage']=='calibration'
        if c['device']=='clock':shot('10-scope')
        box=loc('input[type=range]').bounding_box()
        pg.mouse.click(box['x']+16+(box['width']-32)*c['calibration']/100,box['y']+22)
    click('cover','tool:screwdriver')
    for i in range(4):click('screw:'+str(i))
    if first:wait(925)
    click('power')
    visible('result' if c.get('date') else 'postcard')
def flow():
    launch()
    verify_art();no_clip()
    assert js('document.querySelectorAll("audio").length')<=18
    shot('01-shelf')
    click('inventory');assert '匠心收藏印章' in body();close()
    click('preview');shot('11-challenge');close()
    c=contracts[2]
    prepare(c,True);repair(c,True)
    shot('05-postcard')
    assert loc('.remind').bounding_box()['y']<823
    assert '面包房' in body()
    assert count('submitScore')==1 and last('submitScore')['score']==saved()['latest']['score']
    assert last('setCloseRetentionEnabled')['enabled']
    assert last('setKeepScreenOn')=={'keepScreenOn':False}
    pg.wait_for_selector('#modal[data-view=gift]')
    click('redeemOpen');aligned()
    shot('08-follow')
    assert saved()['followShown'] and not saved()['followGiftClaimed']
    close();click('certificate');shot('06-certificate')
    assert js('document.querySelector("#card").width')==1080
    assert loc('.remind').count()==1
    click('comment')
    arg=last('interactionOpenApi');payload=arg['payload']
    assert payload['action']=='post_comment' and payload['media_bean'][0]['cover_image_url']=='temp/card.png'
    snap=payload['miniToolSnapshotInfo']
    assert len(snap.encode())<=2048 and json.loads(snap)['id']==c['id']
    assert saved()['shareRewardCount']==1
    png=base64.b64decode(js('png').split(',')[1])
    assert dim(png)==(1080,1440)
    (SHOTS/'report-1080x1440.png').write_bytes(png)
    click('note')
    arg=last('postNote')
    assert arg['pageType']=='photo_publish' and arg['mediaInfo']['image_resources']==[{'url':'temp/card.png'}]
    assert saved()['shareRewardCount']==2
    click('replay');visible('letter');click('back','rank')
    shot('07-day')
    assert last('getRankList')['period']=='day' and '第 7 名' in body()
    click('rank:week');assert '500+' in body()
    click('rank:all');assert '本期暂无成绩' in body()
    click('rank:day');assert count('getRankList')==3
    assert 'MockPrivate' not in json.dumps(saved())+body()
    js('tick(46000);cfg.me="NOT_PARTICIPATING"');click('rank:day')
    assert count('getRankList')==4 and '未参与' in body()
    close();click('more');shot('09-more')
    assert '当前在玩' in body() and loc('.game').count()==5
    click('gift');aligned()
    pg.set_viewport_size(dict(width=844,height=390));wait(180);aligned();no_clip()
    pg.screenshot(path=SHOTS/'landscape.png')
    pg.set_viewport_size(dict(width=390,height=844));wait(180);aligned();close()
    calls=js('calls.filter(o=>o.k.startsWith("vibrate"))')
    assert all(b['ms']-a['ms']>=59 for a,b in zip(calls,calls[1:]))
    metrics['haptics']=sorted(set((a.get('arg') or {}).get('type','long') for a in calls))
    assert count('vibrateLong')>=1
    assert not errors,errors
    launch(snapshot=snap,local=saved())
    visible('letter')
    launch(snapshot='{"id":"bad","sandbox":true}',local=fresh);visible('shelf')
    print('flow OK',metrics,flush=True)

def all_jobs():
    launch(local=dict(fresh,reduced=True),noCloud=True,secondary=True)
    for i,c in enumerate(contracts):
        print('pointer',c['id'],flush=True)
        prepare(c);repair(c)
        if i==0:
            assert count('ai')==2 and '面包房' in body()
            pg.wait_for_selector('#modal[data-view=gift]');close()
        assert saved()['completedContracts']==[item['id'] for item in contracts[:i+1]]
        click('back')
    assert count('submitScore')==30 and not count('postNote') and not count('interactionOpenApi')
    assert all(0<=n<=1000000 for n in js("seen('submitScore').map(a=>a.arg.score)"))
    click('book')
    assert loc('.seal:enabled').count()==30
    if sel('read:epilogue').count():click('read:epilogue')
    shot('12-epilogue')
    assert 'epilogue' in saved()['lettersRead']
    click('back','cycle','settings','mode:master','back','daily');visible('work')
    assert state()['mode']=='master' and state()['id'].startswith('daily-')
    assert saved()['mat']==1
    daily=json.loads(run('node','--input-type=module','-e',"import {dailyContract} from './web/engine/repairEngine.js';console.log(JSON.stringify(dailyContract(process.argv[1])))",state()['id'][6:]))
    repair(daily)
    assert daily['date'] in saved()['dailyDone']
    click('back','device:pager','sandbox');strip(True)
    click('cover','tool:screwdriver','screw:0','screw:1','screw:2','screw:3','power')
    visible('result')
    wait(2050);assert not loc('#modal').is_visible()
    metrics['tickets']=30
    print('all 30 + sandbox OK',flush=True)

def gifts():
    launch(local=fresh)
    click('gift');return_gift(500);assert state()['stamps']==0
    js("window.dispatchEvent(new Event('blur'));tick(1700)");close()
    js("window.dispatchEvent(new Event('focus'))");assert state()['stamps']==0
    click('gift','redeemOpen')
    assert loc('#redeem input').get_attribute('placeholder')=='输入作者主页获取的兑换码'
    code('invalid');assert state()['hints']==0
    code('fugu2026');code('FUGU2026')
    assert saved()['hints']==3 and not saved()['followGiftClaimed']
    return_gift(1300)
    assert saved()['hints']==6 and saved()['stamps']==2 and sel('claim').is_disabled()
    code('xhs2026');assert saved()['hints']==9
    close();click('gift');return_gift(1400,True);assert state()['stamps']==3
    close();click('job:cassette-1','begin','hint')
    assert loc('.marked').count()==1 and saved()['hints']==8
    click('hint');assert saved()['hints']==8
    # Restart with the host record and a different cloud device.
    old=saved()
    launch(local=old,remote=dict(fresh,completedContracts=['radio-2'],shareRewardDate=old['shareRewardDate'],shareRewardCount=2,shared=2))
    wait(120)
    assert saved()['hints']==14 and saved()['completedContracts']==['radio-2'] and saved()['shareRewardCount']==2
    assert last('updateCloudStorage')['items'][0]['id']=='row'
    click('gift','redeemOpen');code('XHS2026');code('FUGU2026')
    assert saved()['hints']==14 and sel('claim').is_disabled()
    launch(local=fresh,remote=old)
    click('gift','redeemOpen');code('XHS2026');assert saved()['hints']==8 and sel('claim').is_disabled()
    launch(local=fresh,noCloud=True);click('gift');return_gift(1400,True)
    assert saved()['followGiftClaimed'] and saved()['hints']==3 and count('addCloudStorage')==0
    launch(local=fresh);click('gift')
    js("""()=>{const b=document.querySelector('[data-action="claim"]');window.dispatchEvent(new Event('blur'));tick(1600);b.click();b.click();window.dispatchEvent(new Event('focus'))}""")
    wait(90)
    assert saved()['hints']==3 and saved()['stamps']==1
    assert count('addCloudStorage')==1
    click('redeemOpen');code('fugu2026');assert saved()['hints']==6
    print('claim merge, restart, concurrent, code OK',flush=True)
def storage():
    launch(local=dict(fresh,schemaVersion=1,completedContracts=['radio-1','bad','radio-1']))
    assert saved()['schemaVersion']==2 and saved()['completedContracts']==['radio-1']
    launch(local=fresh,badRead=True);click('cycle');assert count('setStorage')==0
    launch(local=fresh,badWrite=True);click('cycle');assert not count('addCloudStorage') and '未保存' in body()
    launch(local=fresh,cloudDenied=True);click('cycle','cycle')
    assert saved()['mat']==2 and count('addCloudStorage')==1
    launch(local=fresh,noCloud=True);click('settings','audio','music','mode:master','back')
    launch(local=saved());assert state()['mode']=='master'
    click('cycle')
    assert js("document.getElementById('music').paused") and not saved()['audio']
    launch(local=fresh)
    click('note');wait(100)
    cloud=last('addCloudStorage')['items'][0]['content']
    assert cloud['hints']==3 and len(json.dumps(cloud,ensure_ascii=False).encode())<=65536
    click('note','note');assert count('updateCloudStorage')==0
    days=[(date(2000,1,1)+timedelta(days=i)).isoformat() for i in range(5300)]
    launch(local=dict(fresh,dailyDone=days))
    click('cycle');wait(90)
    assert len(saved()['dailyDone'])==5300 and not count('addCloudStorage')
    print('storage OK',flush=True)
def shares():
    launch(local=fresh)
    js("document.querySelector('[data-action=note]').click();document.querySelector('[data-action=comment]').click()")
    wait(130);assert saved()['shareRewardCount']==1 and count('interactionOpenApi')==0
    click('comment','note','comment')
    assert saved()['shareRewardCount']==3 and saved()['stamps']==3 and count('interactionOpenApi')==2
    assert '已领满' in body()
    old=saved();old['shareRewardDate']='2020-02-01'
    launch(local=old);click('comment');assert saved()['shareRewardCount']==1 and saved()['stamps']==4
    for key in ['cancel','reject','panel','timeout']:
        launch(local=fresh,**{key:True})
        click('note');wait(210);click('comment');wait(210)
        assert count('postNote')==1 and count('interactionOpenApi')==1
        assert state()['stamps']==0 and saved()['shareRewardCount']==0
    for cfg in [dict(version=9480),dict(omit='interactionOpenApi')]:
        launch(**cfg);click('comment')
        assert count('saveImageToPhotosAlbum')==1 and '贴图' in body() and not count('interactionOpenApi') and state()['hints']==0
        js('cfg.reject=true');click('comment');assert loc('.preview').is_visible()
    launch(browser=True);click('note');assert loc('.preview').is_visible();close();click('comment');assert loc('.preview').is_visible()
    launch(omit='postNote');click('note');assert not loc('.preview').count() and '未完成' in body()
    click('preview','album','friend');assert count('share')==1 and state()['stamps']==0
    print('distribution OK',flush=True)
def ranking():
    boundary=run('node','--input-type=module','-e',"""
      const scores=[]
      globalThis.window={xhs:{launchOptions:{miniToolEnv:{buildVersion:9550000}},
        miniTool:{getRankList(){},getMyRank(){},submitScore({score}){scores.push(score);return {success:true}}}}}
      globalThis.document={documentElement:{style:{setProperty(){}}}}
      globalThis.innerWidth=390;globalThis.innerHeight=844
      const host=await import('./xhs/host.js')
      await host.readHost()
      for(const n of [Infinity,-Infinity,NaN,-2000000,2000000,0])await host.submit(n)
      console.log(JSON.stringify(scores))
    """)
    assert json.loads(boundary)==[-1000000,1000000,0]
    launch(retries=4);click('rank')
    assert '正在整理' in body()
    pg.wait_for_function("seen('getRankList').length===5",timeout=11000)
    delays=js("seen('getRankList').map(a=>a.ms)")
    assert all(b-a>=d-10 for a,b,d in zip(delays,delays[1:],[500,1000,2000,4000]))
    metrics['backoff_ms']=[round(b-a) for a,b in zip(delays,delays[1:])]
    launch(rankError=1005);click('rank');assert not sel('rank').count()
    launch(rankError=2009);click('rank','rank:all')
    assert count('getRankList')==1 and '稍后再试' in body()
    js('tick(61000);cfg.rankError=0;cfg.empty=true');click('rank:week')
    assert count('getRankList')==2 and '还没有' in body()
    print('ranking OK',flush=True)
def runtime():
    launch(asyncVersion=True,hang=True)
    assert not sel('rank').count() and count('getLaunchOptions')==1
    launch(version=9532,local=fresh);click('settings')
    assert not sel('tip').count()
    click('back','device:camera','sandbox');strip()
    click('cover','tool:screwdriver','screw:0','screw:1','screw:2','screw:3','power')
    assert not count('setCloseRetentionEnabled')
    launch(version=9533,asyncVersion=True,local=dict(fresh,reduced=True),aiFail=True)
    assert count('getLaunchOptions')==1
    click('settings','tip','back')
    assert count('rewardAuthor')==1 and state()['hints']==0
    prepare(contracts[0]);repair(contracts[0])
    assert '旧时光又转起来' in body() and count('ai')==2 and count('setCloseRetentionEnabled')==1
    launch(separate=True,local=fresh,denyAudio=True)
    assert loc('nav').bounding_box()['y']>=59
    click('gift');assert not loc('.aim i').count();close()
    assert js('music.paused')
    js('cfg.denyAudio=false')
    sel('cycle').tap()
    pg.wait_for_function('!music.paused && music.currentTime>0')
    assert js("Array.from(document.querySelectorAll('audio')).every(a=>!a.error && a.readyState>1)")
    metrics['channels']=js("document.querySelectorAll('audio').length")
    assert metrics['channels']<=18
    click('device:torch','job:torch-2','begin')
    wait(100);click('power');wait(1100)
    assert js("seen('vibrateShort').some(e=>e.arg.type==='heavy')")
    metrics['haptics']=sorted(set(metrics['haptics']+['heavy']))
    assert metrics['haptics']==['heavy','light','long','medium']
    assert last('setKeepScreenOn')['keepScreenOn']
    js('visibility(true)');assert state()['paused'] and js('music.paused') and not last('setKeepScreenOn')['keepScreenOn']
    js('visibility(false)');wait(180);assert not state()['paused'] and not js('music.paused')
    js("window.dispatchEvent(new Event('pagehide'))");assert js('music.paused')
    js("window.dispatchEvent(new Event('pageshow'))");wait(150);assert not js('music.paused')
    click('back');assert not last('setKeepScreenOn')['keepScreenOn']
    for event in ['touchstart','touchend','pointerdown','click','keydown']:
        js("e=>{music.pause();document.dispatchEvent(new Event(e))}",event)
        pg.wait_for_function('!music.paused');wait(120)
    for width,height in [(320,568),(844,390),(390,844)]:
        pg.set_viewport_size(dict(width=width,height=height));wait(125);no_clip()
        assert loc('nav').bounding_box()['y']>=59
    print('runtime and audio OK',flush=True)

def suite():
    global browser
    check()
    report=json.loads((DIST/'build.json').read_text())
    assert hashlib.sha256(ZIP.read_bytes()).hexdigest()==report['sha256']
    with zipfile.ZipFile(ZIP) as z:
        assert not z.testzip() and all((OUT/name).read_bytes()==z.read(name) for name in z.namelist())
    for name,size in [('icon-1024',(1024,1024)),('cover-3x4',(1080,1440))]:
        data=(DIST/'xhs-store'/(name+'.png')).read_bytes()
        assert dim(data)==size
        metrics[name]=len(data)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        metrics['browser']=browser.version
        try:
            for case in (flow,storage,ranking,shares,runtime,gifts,all_jobs):
                case()
                assert not errors,errors
        except Exception:
            print(errors,body()[:400],state(),flush=True)
            pg.screenshot(path=DIST/'failure.png')
            raise
        finally:browser.close()
    assert hashlib.sha256(ZIP.read_bytes()).hexdigest()==report['sha256']
    checks=['ZIP/CRC','audits','static','ES2017/cold start','30 tickets + modes','storage','rank','sharing','host','lifecycle','creator tabs','device playback','follow gift','codes','catalog','landscape-only engine','Canvas performance']
    result=[dict(id=i,name=n,status={11:'not_run',12:'browser_only',13:'mock_only',16:'not_applicable',17:'browser_only'}.get(i,'passed')) for i,n in enumerate(checks,1)]
    (DIST/'qa.json').write_text(json.dumps(dict(build=report,checks=result,metrics=metrics,errors=errors),indent=2,ensure_ascii=False))
    print('DONE',metrics,flush=True)
if __name__=='__main__':suite()
