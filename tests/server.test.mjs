import test from 'node:test'
import assert from 'node:assert/strict'
import {openInventory,linkKey} from '../src/access.ts'

const project={url:'https://example.invalid',key:'public-example'}
const capability='a'.repeat(43)
test('El enlace público muestra ejemplos sin solicitar una sesión',async()=>{
  const stop=async()=>{throw new Error('No debe acceder a la red')}
  assert.equal(await openInventory('',project,stop),null)
  assert.equal(linkKey('#'),null)
  for(const hash of ['#mcm=123','#mcm='+capability+'0','#mcm=','?mcm='+capability]){
    await assert.rejects(openInventory(hash,project,stop),/incompleto/)
  }
})
test('La clave viaja solo en la cabecera de la petición HTTPS a Supabase',async()=>{
  const fake=async(url,opts)=>{
    assert.equal(url.href,project.url+'/functions/v1/mcm-session')
    assert.equal(opts.method,'POST')
    assert.equal(opts.headers['x-inventory-link'],capability)
    assert.equal(opts.cache,'no-store')
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.redirect,'error')
    assert.equal(opts.referrerPolicy,'no-referrer')
    return Response.json({access_token:'stub',refresh_token:'test',other:'filtered'})
  }
  assert.deepEqual(await openInventory('#mcm='+capability,project,fake),{access_token:'stub',refresh_token:'test'})
})
test('Un enlace revocado o una respuesta incompleta nunca abren el inventario',async()=>{
  const hash='#mcm='+capability
  await assert.rejects(openInventory(hash,project,async()=>new Response(null,{status:403})),/no es válido/)
  await assert.rejects(openInventory(hash,project,async()=>Response.json({})),/enlace privado/)
  await assert.rejects(openInventory(hash,{...project,url:'http://example.invalid'}),/segura/)
})
