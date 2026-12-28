import test from 'node:test'
import assert from 'node:assert/strict'
import {applyChange,empty,fresh,newItem,demo,filterItems} from '../src/model.ts'
test('CRUD de secciones y artículos, bloqueo de cambios desactualizados y límites de fotos',()=>{
  const section={...fresh(),name:'Cuerdas',icon:'guitar',color:'purple'}
  let data=applyChange(empty(),{type:'section',row:section})
  const item={...newItem(section.id),name:'LP',photos:[crypto.randomUUID()+'.jpg']}
  data=applyChange(data,{type:'item',row:item})
  assert.throws(()=>applyChange(data,{type:'section',row:data.sections[0],remove:true}),/Mueve/)
  assert.throws(()=>applyChange(data,{type:'item',row:item}),/dispositivo/)
  assert.throws(()=>applyChange(data,{type:'item',row:{...data.items[0],photos:Array.from({length:9},()=>crypto.randomUUID()+'.jpg')}}),/fotos/)
  data=applyChange(data,{type:'item',row:{...data.items[0],section_id:null,favorite:true}})
  assert.equal(data.items[0].revision,2)
  data=applyChange(data,{type:'section',row:data.sections[0],remove:true})
  data=applyChange(data,{type:'item',row:data.items[0],remove:true})
  assert.deepEqual(data,empty())
})
test('Filtros por sección, acentos, cantidad y favoritos',()=>{
 const catalog=demo()
 assert.equal(filterItems(catalog,'all','fotografia','new').length,2)
 assert.equal(filterItems(catalog,'stars','', 'new').length,2)
 assert.equal(filterItems(catalog,'all','', 'qty')[0].quantity,3)
 assert.equal(filterItems(catalog,'demo-s0','sala Shure','name')[0].name,'Shure SM58')
})
