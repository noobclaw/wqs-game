import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import '../web/engine.js'
import '../web/board.js'
import '../web/i18n.js'

const source=file=>readFileSync(new URL('../web/'+file+'.js',import.meta.url),'utf8')
const js=source('app')
const checks=[]
function check(label,test){
  try{test()}catch(e){checks.push(label+' '+e.message)}
}
check('cold start',()=>{
  const stage={style:{}},window={visualViewport:{height:0,width:0}}
  const doc={clientHeight:0,clientWidth:0}
  const viewport=vm.runInNewContext('('+js.match(/^function viewport\(\)\{[\s\S]*?^\}/m)[0]+')',
    {stage,window,document:{documentElement:doc},innerWidth:0,innerHeight:0,resize(){}})
  viewport()
  assert.equal(stage.style.height,'100dvh')
  doc.clientHeight=812
  viewport()
  assert.equal(stage.style.height,'100dvh')
  doc.clientWidth=375
  viewport()
  assert.equal(stage.style.height,'812px')
})
check('store retry',()=>{
  const scope={phase:'empty',modal:'',game:true}
  const receive=vm.runInNewContext('('+js.match(/^window\.fairStore=([\s\S]*?^\})/m)[1]+')',scope)
  receive('products','',false)
  assert.equal(scope.phase,'')
  receive('pending','',false)
  receive('products','',false)
  assert.equal(scope.phase,'pending')
  receive('products','',true)
  assert.equal(scope.phase,'')
})
check('trays',()=>{
  for(const s of [1,-1]){
    const [x,y]=Art.pos(-1,0,s)
    assert(x>630&&(y-432)*s>30)
    assert.equal(Art.locate(x,y,s),-1)
    assert.notEqual(Art.locate(x,y,-s),-1)
    for(let i=1;i<=24;i++)assert.equal(Art.locate(...Art.pos(i,4),s),i)
  }
})
check('chapter titles',()=>{
  assert.equal(I18N.dict.prime[0],'Extend the prime')
  for(const key of ['prime','anchor','builders','hit','race']){
    for(const title of I18N.dict[key])assert.doesNotMatch(title,/ (at|on|in|to|à|en|de|sur|em|auf|su|عند|على|في)$/i)
  }
})
// Inspect the actual reply search, without exporting test hooks in the app.
check('doubles reply',()=>{
  const scope={}
  vm.runInNewContext(source('engine').replace('return {bar,point','return {visit,bar,point'),scope)
  for(const s of [1,-1]){
    const b=Array(26).fill(0)
    for(const [j,n] of [[24,3],[20,3],[16,3],[6,2],[5,2],[4,-1],[3,1]])b[FP.point(j,s)]=n*s
    const first=new Set()
    scope.FP.visit(b,s,FP.dice(2,2),()=>first.clear(),(_,path,n)=>{
      assert.equal(n,4)
      first.add(FP.point(path[0].to,s))
    },2)
    assert(first.has(4)&&first.has(3),'first moves missed the home hit or point')
  }
})
assert.deepEqual(checks,[])
console.log('Cold start, store retry, trays, chapters and tactical double replies passed')
