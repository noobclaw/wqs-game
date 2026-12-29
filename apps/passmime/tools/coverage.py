"""Second pass against the built artifact. Check every pack entry and both viewport geometries."""
import sys
sys.dont_write_bytecode=True
import qa
from playwright.sync_api import sync_playwright
from pathlib import Path
import json

with sync_playwright() as p:
    qa.browser=p.chromium.launch()
    qa.load(data=json.dumps(dict(duration=0,auto=False,taboo=True,followShown=True)))
    for i in range(18):
        el=qa.page.locator('.deck').nth(i)
        el.evaluate("b=>b.scrollIntoView({block:'center'})")
        el.tap()
        qa.wait(3100)
        assert qa.ev('round.index')==i
        qa.tap('#right')
        qa.end()
        qa.check("round.score===1 && modal===''")
        qa.click('[data-action=home]')
    qa.play('#random')
    results={}
    for w,h in ((390,844),(844,390)):
        qa.size(w,h)
        data=qa.ev("""()=>{
            const previous=round.cards;const result={tested:0,overflow:0,smallestFont:999};
            const bounds=e=>e.getBoundingClientRect();
            const inside=(el,area)=>{
              const a=bounds(el),b=bounds(area);
              return a.left>=b.left-2&&a.right<=b.right+2&&a.top>=b.top-2&&a.bottom<=b.bottom+2;
            };
            for(const pack of decks){
              round.cards=pack.cards.slice();
              for(const card of pack.cards){
                showCard();
                const elements=[$('#word'),...all('#forbidden b')];
                if(!elements.every(el=>inside(el,$('#clue'))&&el.scrollWidth<=el.clientWidth+2))result.overflow++;
                result.tested++;
                result.smallestFont=Math.min(result.smallestFont,parseFloat($('#word').style.fontSize));
                round.cards.shift();
              }
            }
            round.cards=previous;showCard();return result;
        }""")
        print(w,h,data)
        results[f'{w}x{h}']=data
    assert not qa.errors,qa.errors
    Path('dist/layout-report.json').write_text(json.dumps(dict(sha256=qa.report['artifact']['sha256'],pack_taps=18,taboo=results),indent=2))
    assert all(item['overflow']==0 and item['tested']==2160 for item in results.values())
    qa.browser.close()
