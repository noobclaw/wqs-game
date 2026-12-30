import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import '../web/engine.js'
const source=readFileSync(new URL('../web/app.js',import.meta.url),'utf8')
const recover=vm.runInNewContext('('+source.slice(source.indexOf('function restore()'),source.indexOf('function pack('))+')',{E:FP,Fair,read:()=>JSON.parse(JSON.stringify(fixture)),int:(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max})
const pack=Fair.make('fixture')
pack.log=[pack.pairs[0]]
const pair=pack.log[0]
const clean={b:FP.initial(),start:FP.initial(),s:-1,two:false,real:false,phase:'move',roll:FP.dice(...pair),moves:[],pair,m:FP.match(),packs:[pack],stats:{top:[],turns:0,hits:0,chain:0,errors:0,humans:0}}
let fixture=clean
assert.deepEqual(recover(),clean)
fixture={...clean,plan:'bad'}
assert(!recover()?.plan,'malformed pending plan must never execute')
for(const bad of [{pair:[1,1],roll:[1,1,1,1]},{stats:{...clean.stats,top:[null]}},{b:[]},{phase:'end'},{end:{winner:1,mult:4}},{s:8},{packs:[]},{puzzle:true},{moves:[{from:22,to:7,die:1}]}]){
  fixture={...clean,...bad}
  assert.equal(recover(),null)
}
console.log('Corrupt save fixtures passed')
