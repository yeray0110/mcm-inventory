// The fragment stays in the browser. Only the private function receives this capability.
export function linkKey(hash:string):string|null {
  if(!hash || hash==='#')return null
  const match=/^#mcm=([A-Za-z0-9_-]{43})$/.exec(hash)
  if(!match)throw new Error('El enlace privado está incompleto. Ábrelo entero, incluida la parte que empieza por #mcm=.')
  return match[1]
}
export async function openInventory(hash:string,project:{url:string,key:string},transport:typeof fetch=fetch){
  const key=linkKey(hash)
  if(!key)return null
  const target=new URL('/functions/v1/mcm-session',project.url)
  if(target.protocol!=='https:')throw new Error('Se necesita una conexión segura.')
  const res=await transport(target,{
    method:'POST',headers:{'x-inventory-link':key,'apikey':project.key},cache:'no-store',
    referrerPolicy:'no-referrer',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)
  })
  if(res.status===403)throw new Error('Este enlace privado no es válido. Abre el enlace completo de tu inventario.')
  if(!res.ok)throw new Error('No se pudo abrir el inventario. Vuelve a intentarlo en un momento.')
  const session=await res.json()
  if(typeof session?.access_token!=='string'||typeof session?.refresh_token!=='string')throw new Error('Vuelve a abrir el enlace privado.')
  return {access_token:session.access_token as string, refresh_token:session.refresh_token as string}
}
