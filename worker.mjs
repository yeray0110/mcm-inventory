// Server entry. build.mjs injects static assets when creating the deployable Worker.
const api='https://dhiwjqthtikaafadsead.supabase.co/functions/v1/mcm-session'
const deny=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
export async function serve(request,env,assets,transport=fetch){
  const url=new URL(request.url)
  if(url.pathname==='/api/session'){
    const viewer=request.headers.get('oai-authenticated-user-id')
    if(!viewer || !env.MCM_API_TOKEN)return deny(403)
    if(request.method!=='POST' || request.headers.get('x-mcm-inventory')!=='1'
        || (request.headers.has('origin') && request.headers.get('origin')!==url.origin))return deny(403)
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(viewer))
    const userKey=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
    try{
      const response=await transport(api,{method:'POST',redirect:'error',headers:{
        'x-mcm-viewer':userKey,'x-mcm-token':env.MCM_API_TOKEN
      }})
      if(!response.ok)return deny(502)
      const {access_token,refresh_token}=await response.json()
      if(!access_token || !refresh_token)return deny(502)
      return Response.json({access_token,refresh_token},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
    }catch{return deny(502)}
  }
  if(!['GET','HEAD'].includes(request.method))return deny(405)
  const asset=assets[url.pathname==='/'?'/index.html':url.pathname]
  if(!asset)return deny(404)
  const [type,encoded]=asset
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{headers:{
    'content-type':type,'x-content-type-options':'nosniff','referrer-policy':'no-referrer',
    'cache-control':url.pathname.startsWith('/assets/')?'private, max-age=86400':'private, no-cache'
  }})
}
