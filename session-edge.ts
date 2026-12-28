// Supabase Edge Function: mcm-session. Receives only the private site's requests.
import {createClient} from "npm:@supabase/supabase-js@2.121.0"
const acceptedDigest="2e07ffad948f80ecdda3e076e3bfb80dc5958752d6dd40749ccd666b4739f804"
const encode=(v:string)=>new TextEncoder().encode(v)
const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('')
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}

Deno.serve(async request=>{
  if(request.method!=='POST')return reply({error:'POST required'},405)
  const token=request.headers.get('x-mcm-token')??''
  const clientId=request.headers.get('x-mcm-viewer')??''
  if(!/^[a-f0-9]{64}$/.test(token) || !/^[a-f0-9]{64}$/.test(clientId)
      || hex(await crypto.subtle.digest('SHA-256',encode(token)))!==acceptedDigest)
    return reply({error:'Forbidden'},403)
  try{
    const url=Deno.env.get('SUPABASE_URL')!
    const pub=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default || Deno.env.get('SUPABASE_ANON_KEY')!
    const db=createClient(url,pub,options)
    const k=await crypto.subtle.importKey('raw',encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign'])
    const derive=async (label:string)=>hex(await crypto.subtle.sign('HMAC',k,encode('mcm-inventory:'+label+':'+clientId)))
    // A private technical identity, tied to this site and viewer. No real email or email delivery.
    const email='mcm-'+(await derive('alias')).slice(0,40)+'@mcm-inventory.invalid'
    const password='Mcm!2'+await derive('user')
    let auth=await db.auth.signInWithPassword({email,password})
    if(auth.error?.code==='invalid_credentials'){
      // Admin privileges apply only to provisioning the internal identity, never to inventory reads/writes.
      const adminKey=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
      const admin=createClient(url,adminKey,options)
      const created=await admin.auth.admin.createUser({
        email,password,email_confirm:true,app_metadata:{source:'mcm-private-site'}
      })
      if(created.error && !['email_exists','user_already_exists'].includes(created.error.code||''))return reply({error:'Provisioning failed'},503)
      auth=await db.auth.signInWithPassword({email,password})
    }
    const s=auth.data.session
    if(!s || auth.error || s.user.app_metadata.source!=='mcm-private-site')return reply({error:'Session unavailable'},503)
    return reply({access_token:s.access_token,refresh_token:s.refresh_token})
  }catch{return reply({error:'Service unavailable'},503)}
})
