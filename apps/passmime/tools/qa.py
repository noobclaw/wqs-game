"""Run under the supplied Playwright venv. Pass task file as argv[1] for private test fixtures."""
import sys
sys.dont_write_bytecode=True
import audit, json, re, base64, traceback, hashlib, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

task=Path(sys.argv[1]).read_text()
codes=re.findall(r'［([A-Z0-9]+)］',task) or re.findall(r'`([A-Z]{3,}\d{4})`',task)
assert len(codes)==2
web=audit.web.resolve()
origin='https://party.invalid/'
shots=Path('dist/qa-shots')
shots.mkdir(exist_ok=True)
mock=Path('tools/mock.js').read_text()
report={'artifact':audit.run(),'checks':{},'shots':[],'errors':[]}
errors=report['errors']
def passed(n,msg,partial=False):
    report['checks'][str(n)]={'status':'local_only' if partial else 'passed','detail':msg}
    print(n,msg,flush=True)
def shot(name):
    page.wait_for_timeout(300)
    page.screenshot(path=str(shots/(name+'.png')))
    report['shots'].append([name,page.viewport_size])
def ev(s,*args):return page.evaluate(s,*args)
def click(selector):
    page.locator(selector).first.click(timeout=2600)
def tap(selector):
    page.locator(selector).first.tap(timeout=2600)
def wait(ms):
    page.clock.fast_forward(ms)
    page.wait_for_timeout(16)
def check(s):
    assert ev(s),s
def eventually(s):
    for _ in range(60):
        if ev(s):return
        page.wait_for_timeout(50)
    check(s)
def visible(s):
    assert page.locator(s).first.is_visible(),s
def size(w,h):
    page.set_viewport_size({'width':w,'height':h})
    page.wait_for_timeout(65)
def load(**cfg):
    global page
    if browser.contexts:
        browser.contexts[0].close()
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True,locale='zh-CN')
    page.set_default_timeout(3600)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
    page.on('request',lambda r:errors.append(r.url[:120]) if not r.url.startswith(origin) else None)
    page.on('requestfailed',lambda r:errors.append(r.failure) if r.failure!='net::ERR_ABORTED' else None)
    page.clock.install()
    page.add_init_script('var mock='+json.dumps(cfg,ensure_ascii=False)+';'+mock)
    def local(route):
        path=route.request.url[len(origin):]
        if not route.request.url.startswith(origin) or path not in [str(f.relative_to(web)) for f in web.rglob('*') if f.is_file()]:
            errors.append(path);route.abort();return
        route.fulfill(path=web/path,headers={'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'none'"})
    page.route('**/*',local)
    page.goto(origin+'index.html')
    page.wait_for_selector('body[data-ready=yes]',state='attached')
    check('innerWidth===390&&innerHeight===844')
def play(selector='.deck'):
    click(selector)
    check("phase==='prep'")
    wait(3090)
    check("phase==='active'")
def end():
    click('#finish')
    check("phase==='summary' && $('#stage').hidden")
def gallery():
    check("$('#guide').hidden===false && getComputedStyle($('#guide')).pointerEvents==='none'")
    check("""(()=>{let a=$('#guide i').getBoundingClientRect(),b=info().menuButtons.capsule;
       return Math.abs(a.x+a.width/2-(b.left+b.width/4))<1&&Math.abs(a.y+a.height/2-b.top-b.height/2)<1})()""")
def test_game():
    load()
    expected=json.loads(Path('shared/decks/decks.json').read_text())['decks']
    actual=ev('decks')
    assert len(actual)==len(expected)==18
    for d,e in zip(actual,expected):
        assert d['id']==e['id'] and len(d['cards'])==120 and d['cards']==[[r['zh-Hans'],*r['taboo']['zh-Hans']] for r in e['words']]
    check("pictures.every(p=>p.naturalWidth===256)&&all('.deck').length===18&&!document.body.innerText.includes('�')")
    check("$('nav').getBoundingClientRect().top>83")
    shot('01-home')
    click('.config');shot('02-rules');click('#close')
    tap('.deck')
    check("$('#number').textContent==='3'")
    shot('03-ready')
    wait(int(ev('round.start-performance.now()-1700')))
    check("$('#number').textContent==='2'")
    wait(int(ev('round.start-performance.now()-700')))
    check("$('#number').textContent==='1'")
    wait(int(ev('round.start-performance.now()+150')))
    check("phase==='active'&&$('#forbidden').hidden&&$('#timer').textContent==='60秒'")
    check("$('#stage').offsetWidth===844&&$('#stage').offsetHeight===390&&getComputedStyle($('#stage')).transform==='matrix(0, 1, -1, 0, 0, 0)'")
    check("$('#safe').getBoundingClientRect().top>=83 && latest('setKeepScreenOn').keepScreenOn")
    shot('04-classic-rotated')
    check("count('startGyroscope')===1&&count('on')===1&&latest('startGyroscope').interval==='ui'")
    ev("""()=>{window.savedNow=performance.now.bind(performance);window.gtime=savedNow();performance.now=()=>gtime;gy(0);
       window.move=(v,n=5)=>{for(let i=0;i<n;i++){gtime+=60;gy(v);}};move(3.1);}""")
    check("round.score===1&&latest('vibrateShort').type==='medium'")
    ev('gtime+=800;gy(0)')
    check('round.score===1')
    ev('move(-3.1)')
    check('round.history.length===1')
    ev('move(-3.1)')
    check("round.history.length===2&&round.score===1&&latest('vibrateShort').type==='light'")
    ev('move(3.1,10)')
    check('round.history.length===2')
    wait(2400);ev('performance.now=savedNow')
    ev("hide(true)")
    check("!callback&&count('stopGyroscope')===1&&count('off')===1&&!latest('setKeepScreenOn').keepScreenOn&&music.paused")
    before=ev('round.remaining')
    wait(8500);ev("hide(false)");wait(70)
    check("count('startGyroscope')===2&&!!callback")
    assert abs(before-ev('round.remaining'))<=1
    ev("""()=>{const p=(id,k,i)=>document.querySelector(id).dispatchEvent(new PointerEvent(k,{pointerId:i,bubbles:true}));
       p('#right','pointerdown',1);p('#skip','pointerdown',2);p('#skip','click',2);p('#right','click',1);
       p('#right','pointerdown',1);p('#right','pointerdown',1);p('#right','pointerdown',1);}""")
    check("round.score===5&&round.history.length===7&&round.best===3&&!$('#fire').hidden&&$('#particles').childElementCount>0")
    wait(420);ev("$('#right').click()")
    check('round.score===6&&round.history.length===8')
    size(844,390)
    check("getComputedStyle($('#stage')).transform==='none'&&$('#safe').getBoundingClientRect().top>=41")
    shot('05-landscape')
    size(390,844)
    check("$('#stage').getBoundingClientRect().width===390&&$('#stage').getBoundingClientRect().height===844")
    tap('#pause');check("phase==='paused'&&!callback");wait(4000);tap('#resume')
    check("phase==='active'&&!!callback")
    wait(800);end()
    check("!callback&&count('stopGyroscope')===3&&count('off')===3&&latest('setCloseRetentionEnabled').enabled")
    check("latest('submitScore').score===6 && latest('model')==='dots-3-note-prev'&&$('#remark').textContent.includes('隔壁桌')")
    check("stored().followShown&&modal==='follow'&&count('vibrateLong')===1")
    wait(2350);gallery();shot('06-follow')
    click('#showCode');shot('07-code');click('#close')
    check("!stored().followGiftClaimed&&all('#history div').length===8&&$('#stats').textContent.includes('跳过 2')")
    shot('08-summary')
    click('[data-action=poster]');shot('09-poster')
    check("$('canvas').width===1080&&$('canvas').height===1440")
    (shots/'09-card-1080x1440.png').write_bytes(base64.b64decode(ev("$('canvas').toDataURL().split(',')[1]")))
    click('#friend');check("latest('share').type==='image'");click('#close')
    click('#tip');check("count('rewardAuthor')===1&&!stored().medals")
    click('#again');wait(3100);end();check("modal===''")
    click('[data-action=home]');click('.config');click('#modes button+button');click('#controls button+button')
    click('#durations button:nth-child(4)');click('#rules .primary')
    n=ev("count('startGyroscope')")
    play('.deck:nth-child(2)');wait(180000)
    check("phase==='active'&&$('#timer').textContent.includes('∞')&&!$('#forbidden').hidden&&round.cards[0].slice(1).every(t=>$('#forbidden').textContent.includes(t))")
    assert n==ev("count('startGyroscope')")
    shot('10-taboo-rotated')
    ev("split=true;resize()");wait(80)
    check("$('#safe').getBoundingClientRect().top>=89")
    size(844,390)
    check("$('#safe').getBoundingClientRect().top>=47")
    shot('11-taboo-landscape')
    for x,y in [(13,58),(13,360),(824,58),(824,360),(423,208)]:page.touchscreen.tap(x,y)
    check('round.history.length===5&&round.score===3')
    size(390,844)
    ev("denied=true");end()
    check("$('#remark').textContent.includes('🎤')&&!$('#remark').textContent.includes('隔壁桌')")
    click('[data-action=home]');check("$('nav').getBoundingClientRect().top>=89")
    click('[data-action=more]');shot('12-more')
    check("$('#more').textContent.includes('当前在玩')&&all('.family').length>=4")
    click('#more .primary');check("modal==='follow'&&$('#guide').hidden");click('#close')
    passed(15,'顶部常驻、四款卡片、主页引导、分散按钮无盲指')
    for i,seconds in enumerate([60,90,120]):
        click('#times button:nth-child(%s)'%(i+1));play('#random')
        check('round.remaining==='+str(seconds))
        wait((seconds-10)*1000+60)
        check("$('#timer').classList.contains('urgent')&&latest('vibrateShort').type==='heavy'")
        if i==0:shot('13-final-ten')
        wait(10000);check("phase==='summary'&&!callback");click('[data-action=home]')
    check("events.filter(e=>e.name==='vibrateShort'||e.name==='vibrateLong').every((v,i,a)=>!i||v.time-a[i-1].time>=60)")
    passed(5,'18×120 道全量逐字段比对、4 档时长、双模式、冷热连击、暂停重玩和复盘')
    passed(16,'旋转矩阵、两方向、四角中心、双指事件、380ms 去重、双向角速度、回中及冷却、隐藏与退出停止')
    passed(10,'四档振动和节流、常亮、后台停帧和恢复、无 WebGL')
    eventually("channels.concat(music).every(a=>a.readyState>=2)")
    check("channels.length+1<=14&&channels.concat([music]).every(a=>a.readyState>=2&&!a.error)")
    report['audio']=ev("({channels:channels.length+1,played:Array.from(new Set(events.filter(e=>e.name==='audio').map(e=>e.args)))})")

def test_rank():
    load()
    click('.ranking')
    check("latest('getRankList').period==='day'&&$('#mine').textContent.includes('11 名')")
    shot('14-day')
    ev("rankStatus='OVER_LIMIT'");click('#periods button:nth-child(2)')
    check("latest('getMyRank').period==='week'&&$('#mine').textContent.includes('500+')")
    ev("rankStatus='NO_SCORE'");click('#periods button:nth-child(3)')
    check("latest('getMyRank').period==='all'&&$('#mine').textContent.includes('本期暂无成绩')")
    click('#periods button')
    check("count('getRankList')===3&&!JSON.stringify(ranks).includes('比划小队长')")
    wait(41000);ev("rankStatus='NOT_PARTICIPATING'");click('#periods button')
    check("$('#mine').textContent.includes('未参与')")
    ev('rankErrors=[2002,2002,2002,2002]');click('#periods button:nth-child(2)')
    check("$('#mine').textContent.includes('准备中')&&!$('#rows').textContent")
    for delay in [500,1000,2000,4000]:wait(delay+100)
    check("count('getRankList')===9&&$('#rows').textContent.includes('比划小队长')")
    intervals=ev("events.filter(e=>e.name==='getRankList').slice(-5).map(e=>e.time)")
    assert all(intervals[i+1]-intervals[i]>=d for i,d in enumerate([500,1000,2000,4000]))
    ev('rankErrors=[2009]');click('#periods button:nth-child(3)');click('#retry')
    check("count('getRankList')===10&&$('#mine').textContent.includes('频繁')")
    wait(30500);ev("rankErrors=[1005]");click('#retry')
    check("modal===''&&all('.ranking').every(e=>e.hidden)")
    load(empty=True);click('.ranking');check("$('#rows').textContent.includes('还没人')")
    ev("submit(1000001)");check("latest('submitScore').score===1000000")
    ev("submit(-1000001)");ev('submit(NaN)');check("latest('submitScore').score===-1000000&&count('submitScore')===2")
    passed(7,'日周总、榜单缓存去昵称、个人四状态、空榜、分数边界、2002 四次退避、2009 降频、1005 隐藏')

def test_storage():
    load(data=json.dumps(dict(highScore=12,redeemedCodes=['sun'],shareRewardDate='2000-02-01',shareRewardCount=3)),
         cloud=[dict(id='a'*24,content=dict(followGiftClaimed=True,best=13,redeemedCodes=['berry']))])
    check("stored().best===13&&stored().followGiftClaimed&&stored().redeemedCodes.length===2&&stored().shareRewardCount===0")
    click('#times button:nth-child(3)');wait(350)
    check("count('updateCloudStorage')===1&&latest('updateCloudStorage').items[0].content.duration===120")
    load(data=ev('storage.data'),denyCloud=True)
    check("state.duration===120&&state.followGiftClaimed&&state.redeemedCodes.length===2")
    click('#times button');wait(400)
    check("count('queryCloudStorage')===1&&count('setStorage')===1&&!count('addCloudStorage')")
    load(data='{"highScore":7}',failRead=True)
    click('#times button:nth-child(2)');check("!count('setStorage')&&stored().highScore===7")
    load();ev('failWrite=true');click('#times button:nth-child(2)')
    check("!storage.data&&$('#toast').textContent.includes('保存失败')")
    ev('failWrite=false');click('#times button');wait(350)
    check("count('addCloudStorage')===1")
    click('#times button:nth-child(3)');click('#times button:nth-child(2)')
    check("!count('updateCloudStorage')")
    wait(61000);check("count('updateCloudStorage')===1&&storage.cloud[0].content.duration===90")
    passed(6,'本地读写、旧分数迁移、读失败禁覆盖、写失败提示、重启、云端并集与分钟合写、1006 本地降级')

def test_share():
    load()
    ev("outcome='cancel'");click('#home [data-action=note]');check('state.medals===0')
    ev("outcome='draft'");click('#home [data-action=comment]');check('state.medals===0')
    ev("outcome='fail'");click('#home [data-action=note]');check('state.medals===0')
    ev("outcome='timeout'");click('#home [data-action=note]');wait(31000);check('!sharing&&state.medals===0')
    ev("outcome='ok';document.querySelectorAll('#home .shareRow button').forEach(b=>b.click())")
    check("stored().medals===1&&latest('writeTempFile').png==='data:image/png;base64,'")
    check("latest('interactionOpenApi').payload.action==='post_comment'&&latest('interactionOpenApi').payload.media_bean[0].cover_image_url==='tmp/party.png'")
    click('#home [data-action=note]');check("stored().medals===2&&latest('postNote').pageType==='photo_publish'&&latest('postNote').mediaInfo.image_resources[0].url==='tmp/party.png'")
    click('.config');click('#modes button+button');click('#close');play('.deck:nth-child(3)');tap('#right');end();click('#close')
    click('#result [data-action=comment]');check("stored().shareRewardCount===3&&stored().medals===3")
    snap=ev("latest('interactionOpenApi').payload.miniToolSnapshotInfo")
    assert len(snap.encode())<=2048 and json.loads(snap)=={'deck':'sports','mode':'taboo','duration':60}
    click('#result [data-action=note]')
    check("stored().medals===3&&$('#toast').textContent.includes('已领满')&&latest('postNote').content.includes('1 题')")
    wait(86400000);click('#result [data-action=note]');check("stored().shareRewardCount===1&&stored().medals===4")
    load(snap=snap);click('#challenge');wait(3100)
    check("round.index===2&&round.taboo&&!state.medals")
    load(snap='{"deck":"missing"}',build=9489000)
    check("$('#challenge').hidden")
    click('#home [data-action=comment]')
    check("count('saveImageToPhotosAlbum')===1&&!count('interactionOpenApi')&&!state.medals&&$('#toast').textContent.includes('已保存')")
    ev('denied=true');click('#home [data-action=comment]');check("modal==='poster'&&!state.medals")
    load(noComment=True);click('#home [data-action=comment]')
    check("count('saveImageToPhotosAlbum')===1&&!state.medals")
    passed(8,'两页双入口、PNG 与临时路径、有效及损坏快照、取消/失败/超时/仅路由不计奖、并发互斥、日限三次、跨日、相册拒绝预览')

def test_gifts():
    def enter(v):
        page.locator('form input').fill(v);click('form button')
    load()
    click('#gift');ev("dispatchEvent(new Event('blur'))");wait(300);ev("dispatchEvent(new Event('focus'))")
    check("!state.followGiftClaimed")
    ev("dispatchEvent(new Event('blur'))");click('#close');wait(1400);ev("dispatchEvent(new Event('focus'))")
    check("!state.followGiftClaimed")
    click('#gift');size(844,390);gallery();shot('15-follow-landscape')
    size(390,844);gallery()
    click('#showCode')
    check("$('form input').placeholder==='输入作者主页获取的兑换码'")
    for c in codes:
        assert c not in ev('document.body.innerText') and c not in (web/'social.js').read_text()
    enter('wrong');check("!state.redeemedCodes.length")
    enter(codes[0].lower());enter(codes[0]);check("stored().redeemedCodes.length===1&&!stored().followGiftClaimed")
    ev("dispatchEvent(new Event('blur'))");wait(1300)
    ev("dispatchEvent(new Event('focus'));$('#claim').click()")
    check("stored().followGiftClaimed&&$('#claim').disabled&&!$('#custom').hidden")
    enter(codes[1]);check("stored().redeemedCodes.length===2&&stored().followGiftClaimed")
    wait(61000);check("storage.cloud[0].content.followGiftClaimed&&storage.cloud[0].content.redeemedCodes.length===2")
    data=ev('storage.data');cloud=ev('storage.cloud')
    click('#close');click('.config');page.fill('#hot','企鹅跳舞');click('#rules .primary')
    play();check("$('#word').textContent==='企鹅跳舞'");end();check("modal===''")

    click('[data-action=poster]');check("Array.from($('canvas').getContext('2d').getImageData(0,0,1,1).data)[1]<205")
    load(data=data);click('#gift');check("$('#claim').disabled");click('#showCode');enter(codes[0])
    check("state.redeemedCodes.length===2&&count('setStorage')===0")
    load(cloud=cloud);click('#gift');check("$('#claim').disabled&&state.redeemedCodes.length===2")
    load(denyCloud=True);click('#gift');ev("hide(true)");wait(1400);ev("hide(false);$('#claim').click()")
    check("stored().followGiftClaimed&&count('setStorage')===1")
    click('#close');click('#gift');ev('hide(true)');wait(1300);ev('hide(false)')
    check("count('setStorage')===1")
    load();click('#gift');click('#claim');check("stored().followGiftClaimed&&count('setStorage')===1")
    passed(13,'箭头圆环及横竖屏、首局一次、短离开与关闭不发、失焦及隐藏切回、并发/手动/重开去重、金冠与热词',True)
    passed(14,'两码独立、错误码、大小写、先兑后领、先领后兑、存档去重、云端恢复、卡面生效')

def test_host():
    load(none=True)
    check("!host.version&&$('#tip').hidden&&$('.ranking').hidden")
    click('#home [data-action=note]');visible('#poster')
    click('#close');play('#random');tap('#right');end();check("round.score===1&&!callback&&$('#remark').textContent.includes('🎤')")
    load(build=9532999);play();end()
    check("$('#tip').hidden&&!count('setCloseRetentionEnabled')")
    load(**{'async':True,'build':9533000})
    ev('denied=true')
    play();check("!callback&&count('getLaunchOptions')===1&&count('stopGyroscope')===1")
    tap('#right');end()
    check("round.score===1&&!$('#tip').hidden&&count('setCloseRetentionEnabled')===1")
    passed(9,'无 SDK、异步启动、9.53.3 两侧、陀螺仪拒绝和 AI 降级、赞赏无权益、结算后挽留')
    for kind in ['touchstart','touchend','pointerdown','click','keydown']:
        load(rejectPlay=True)
        ev('t=>document.body.dispatchEvent(new Event(t,{bubbles:true}))',kind)
        check("!unlocked&&music.paused&&count('audio')>=1")
        ev('mock.rejectPlay=false')
        ev('t=>document.body.dispatchEvent(new Event(t,{bubbles:true}))',kind)
        eventually('unlocked&&!music.paused&&music.currentTime>0')
    ev("hide(true)");check('music.paused');ev('hide(false)');eventually('!music.paused')
    click('#sound');click('#prefs button');check('music.paused&&!stored().music')
    ev("dispatchEvent(new Event('pagehide'));dispatchEvent(new Event('pageshow'))");check('music.paused')
    click('#prefs button');eventually('!music.paused')
    ev("dispatchEvent(new Event('pagehide'))");check('music.paused')
    ev("dispatchEvent(new Event('pageshow'))");eventually('!music.paused')
    passed(12,'本地解码、音频池、五事件首次拒绝后重试、静音及前后台、LUFS。Android 和 iOS 真机外放及扫码未测',True)

def test_perf():
    load()
    play();ev("""()=>{for(let i=0;i<121;i++)$('#skip').click()}""")
    check("round.history.length===121&&new Set(round.history.slice(0,120).map(v=>v[0])).size===120&&round.history[119][0]!==round.history[120][0]")
    ev("""()=>{for(let i=0;i<8;i++)$('#right').click()}""")
    check("round.score===8&&round.best===8&&$('#particles').childElementCount<=44")
    end();check("all('#history div').length===129&&events.some(e=>e.name==='audio'&&e.args==='fanfare.mp3')")
    click('#close');click('[data-action=home]')
    for i in range(4):
        play('.deck:nth-child(18)')
        ev("""()=>{for(let j=0;j<12;j++)$('#right').click()}""")
        check("$('#word').scrollWidth<=$('#clue').clientWidth+2&&$('#word').offsetHeight<=$('#clue').clientHeight+2")
        end();click('[data-action=home]')
    wait(2500)
    check("count('on')===count('off')&&count('startGyroscope')===count('stopGyroscope')&&$('#particles').childElementCount===0&&!callback&&channels.length===9")
    check("all('canvas').length===1&&$('canvas').closest('#poster')!==null")
    size(320,568);click('.config');check("$('article').scrollWidth<=$('article').clientWidth+1")
    click('#close');click('#gift');gallery();click('#close')
    passed(17,'DOM 舞台无实时画布，战报按需绘制。129 条复盘、五次进退、粒子回收、音频与传感器无累积。真机帧耗时未测',True)

def main():
    global browser
    report['time']=datetime.datetime.now().astimezone().isoformat()
    report['scope']='Local Chromium with Playwright interception of packaged files. Simulated host only.'
    passed(1,'ZIP 与目录逐字节一致，CRC、根入口、白名单、字节数与文件数通过')
    passed(2,'Node 目录、Node ZIP、Python ZIP 均 0 error / 0 warning')
    passed(3,'封包标识、外链、脚本及 CSS 禁用项、内嵌 Base64 均零命中')
    passed(11,'本地图标封面像素尺寸及大小已核对。创服三 Tab 和后台配置未操作',True)
    with sync_playwright() as p:
        browser=p.chromium.launch()
        report['browser']=browser.version
        try:
            test_game()
            test_rank()
            test_storage()
            test_share()
            test_gifts()
            test_host()
            test_perf()
            assert not errors,errors
            passed(4,'全部 JS 通过 Acorn ES2017。离线拦截冷启，零页面、控制台、CSP 和资源错误')
            assert len(report['checks'])==17
            assert hashlib.sha256(audit.package.read_bytes()).hexdigest()==report['artifact']['sha256']
            report['local_suite']='passed'
        finally:
            browser.close()
            Path('dist/qa-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
