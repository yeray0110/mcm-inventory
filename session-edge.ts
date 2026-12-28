// Supabase Edge Function "mcm-session". Only a verifier for a random link is public.
// Replace this verifier when deploying a different inventory. Never put a link here.
import {createClient} from 'npm:@supabase/supabase-js@2.121.0'
const acceptedDigest='e021875534fa8537d7ead8e70dd0fe5c837f8d94dd3ed8ac0930f1b59c8e240c'
const allowedOrigin='https://yeray0110.github.io'
const encode=(s:string)=>new TextEncoder().encode(s)
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
const cors={
  'Access-Control-Allow-Origin':allowedOrigin,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'x-inventory-link, apikey, content-type',
  'Access-Control-Max-Age':'600',
  'Cache-Control':'no-store',
  'Vary':'Origin'
}
const reply=(body:object,status=200)=>Response.json(body,{status,headers:cors})
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}
const forbidden=()=>reply({error:'Forbidden'},403)

Deno.serve(async req=>{
  if(req.headers.get('origin')!==allowedOrigin)return forbidden()
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  if(req.method!=='POST')return reply({error:'POST required'},405)
  const link=req.headers.get('x-inventory-link') || ''
  if(!/^[A-Za-z0-9_-]{43}$/.test(link))return forbidden()
  const digest=hex(await crypto.subtle.digest('SHA-256',encode(link)))
  if(digest!==acceptedDigest)return forbidden()
  try{
    const url=Deno.env.get('SUPABASE_URL')!
    const pub=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default || Deno.env.get('SUPABASE_ANON_KEY')!
    const db=createClient(url,pub,opts)
    // The server identity is stable across link rotations. Its credentials are never returned.
    const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
    if(!secret)throw Error('Missing server configuration')
    const key=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
    const derive=async(label:string)=>hex(await crypto.subtle.sign('HMAC',key,encode('mcm-inventory:pages:v1:'+label)))
    const email='mcm-'+(await derive('alias')).slice(0,40)+'@mcm-inventory.invalid'
    const password='Mcm!2'+await derive('identity')
    let auth=await db.auth.signInWithPassword({email,password})
    if(auth.error?.code==='invalid_credentials'){
      const adminKey=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default || secret
      const admin=createClient(url,adminKey,opts)
      const created=await admin.auth.admin.createUser({
        email,password,email_confirm:true,app_metadata:{source:'mcm-pages'}
      })
      if(created.error && !['user_already_exists','email_exists'].includes(created.error.code||''))throw Error('Failed to provision')
      auth=await db.auth.signInWithPassword({email,password})
    }
    const s=auth.data.session
    if(!s || s.user.app_metadata.source!=='mcm-pages')throw Error('Invalid session')
    return reply({access_token:s.access_token,refresh_token:s.refresh_token})
  }catch{return reply({error:'Service unavailable'},503)}
})
