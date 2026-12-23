import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {render,convert,loadInput} from '../src/index.mjs'
import {read} from '../src/util.mjs'
class Element {
  constructor(){this.children=[];this.dataset={};this.style={};this.classList={toggle(){}};this.value=''}
  append(n){this.children.push(n)}
  replaceChildren(){this.children=[]}
  setAttribute(k,v){this[k]=v}
  querySelector(){return this}
  click(){this.onclick?.()}
}
test('offline review UI events with restricted storage and a minimal DOM',()=>{
  const rows=convert(loadInput('data/validation.json').items,read('validation/words-validation.json'))
  const html=render(rows,{id:'offline',time:new Date().toISOString(),engine:'test',device:'cpu',notice:''})
  const nodes={},metrics=['all','critical','todo','done'].map(view=>Object.assign(new Element(),{dataset:{view}}))
  const document={getElementById:id=>nodes[id]??=new Element(),createElement:()=>new Element(),querySelectorAll:()=>metrics}
  document.getElementById('payload').textContent=html.split('id="payload">')[1].split('</script>')[0]
  const ctx={document,innerWidth:1200,localStorage:{getItem(){throw Error()},setItem(){throw Error()}},Blob,URL,setTimeout:fn=>fn()}
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],ctx,{timeout:2000})
  assert.equal(nodes.list.children.length,12)
  nodes.next.click();assert.equal(nodes.list.children.length,4)
  nodes.prev.click()
  nodes.list.children[1].click()
  nodes.details.children.at(-1).click()
  metrics[3].click()
  assert.equal(nodes.list.children.length,1)
  nodes.reset.click()
  nodes.search.value='khong gap';nodes.search.oninput();assert.equal(nodes.list.children.length,1)
  nodes.reset.click()
  nodes.filter.value='missing';nodes.filter.onchange();assert.equal(nodes.list.children.length,5)
  nodes.filter.value='conflict';nodes.filter.onchange();assert.equal(nodes.list.children.length,4)
  nodes.export.click()
  nodes.search.value='THIS DOES NOT EXIST';nodes.search.oninput();assert.equal(nodes.export.disabled,true)
  nodes.reset.click();nodes.category.value='incomplete';nodes.category.onchange();assert.equal(nodes.list.children.length,1)
})
