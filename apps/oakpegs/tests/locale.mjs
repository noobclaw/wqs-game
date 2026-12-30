import '../web/i18n.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
// Node 24 bundles the Acorn parser. Validation must work before npm install.
const acorn={}
runInNewContext(process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'],{exports:acorn,module:{exports:acorn}})
const langs=['en','zh-Hant','zh-Hans','ja','ko','de','fr','es','pt-BR','it']
assert.deepEqual(Object.keys(Locale.languages),langs)
const keys=new Set('keep count strike won lost skunk normal double last go thirty pair run flush fifteen nobs heels privacy language wood difficulty levels daily night large auto manual hint motion vibrate music sound t0 t1 t2 t3 t4 r0 r1 r2 pending empty offline discard peg play confirm next cut settings rules'.split(' '))
function walk(node){
  if(!node||typeof node!=='object')return
  if(node.type==='CallExpression'&&node.callee.name==='t'&&node.arguments[0].type==='Literal')keys.add(node.arguments[0].value)
  if(node.type==='Literal'&&typeof node.value==='string'){
    const fixed=node.value.match(/>\s*([\p{L}][\p{L} ]+)\s*</u)
    if(fixed)assert.ok(['Oak Pegs','D'].includes(fixed[1]),'unlocalized '+fixed[1])
  }
  Object.values(node).forEach(walk)
}
for(const name of ['app','engine','puzzles','i18n','audio','board']){
  walk(acorn.parse(readFileSync(new URL('../web/'+name+'.js',import.meta.url),'utf8'),{ecmaVersion:'latest'}))
}
for(const key of keys)assert.ok(Object.hasOwn(Locale.table,key),key)
for(const lang of langs){
  for(const key of Object.keys(Locale.table))assert.ok(Locale.get(key,lang).trim(),key+' '+lang)
  for(const [key,n] of [['chapters',5],['woods',5],['tiers',4]])assert.equal(Locale.get(key,lang).split(',').filter(Boolean).length,n)
}
console.log('AST + locale table:',Object.keys(Locale.table).length,'×',langs.length)
