import test from 'node:test'
import {serve} from '../worker.mjs'
import assert from 'node:assert/strict'
const base='https://example.invalid'
const session=(headers={})=>new Request(base+'/api/session',{method:'POST',headers:{'x-mcm-inventory':'1',...headers}})
const config={MCM_API_TOKEN:crypto.randomUUID()}
const uid={'oai-authenticated-user-id':'owner'}
test('Servidor privado: rechaza identificadores ausentes y peticiones externas',async()=>{
  const stop=()=>{throw new Error('No debe acceder a la red')}
  for(const req of [session(),session({...uid,origin:'https://other.invalid'}),session({...uid,'x-mcm-inventory':''})]){
    assert.equal((await serve(req,config,{},stop)).status,403)
  }
})
test('Servidor privado: misma identidad en dos dispositivos, secreto fuera del navegador',async()=>{
  const ids=new Set()
  const fake=async(url,opts)=>{
    assert.equal(opts.headers['x-mcm-token'],config.MCM_API_TOKEN)
    assert.match(opts.headers['x-mcm-viewer'],/^[a-f0-9]{64}$/)
    ids.add(opts.headers['x-mcm-viewer'])
    return Response.json({access_token:'stub',refresh_token:'test',other:'filtered'})
  }
  for(const name of ['tablet','phone']){
    const r=await serve(session({...uid,'user-agent':name,origin:base}),config,{},fake)
    assert.equal(r.status,200)
    assert.equal(r.headers.get('cache-control'),'no-store')
    assert.deepEqual(await r.json(),{access_token:'stub',refresh_token:'test'})
  }
  assert.equal(ids.size,1)
  await serve(session({'oai-authenticated-user-id':'other'}),config,{},fake)
  assert.equal(ids.size,2)
})
