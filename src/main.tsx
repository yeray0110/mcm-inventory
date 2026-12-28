import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import Dashboard from './Dashboard'
import { Brand } from './parts'
import { previewStore } from './preview'
import { supabaseStore } from './supabase'
import { project } from './project'
import type { Store } from './model'
import './style.css'

async function connect(): Promise<Store> {
  // Local dev never writes to the production database.
  if(import.meta.env.DEV) return previewStore()
  const r=await fetch('./api/session',{
    method:'POST',headers:{'X-MCM-Inventory':'1'},cache:'no-store',signal:AbortSignal.timeout(25000)
  })
  if(!r.ok || r.redirected) throw new Error('session')
  const db=createClient(project.url,project.key,{
    auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}
  })
  const {data,error}=await db.auth.setSession(await r.json())
  if(error || !data.user) throw new Error('session')
  return supabaseStore(db,data.user)
}
function App(){
  const [store,setStore]=useState<Store|null>(null)
  const [error,fail]=useState(false)
  const [attempt,again]=useState(0)
  useEffect(()=>{
    let disposed=false
    connect().then(current=>{if(!disposed)setStore(current)}).catch(()=>{if(!disposed)fail(true)})
    return ()=>{disposed=true}
  },[attempt])
  if(store) return <Dashboard store={store}/>
  return <main className="center"><Brand/>{error?<><p role="alert">No se ha podido abrir el inventario privado. Comprueba tu conexión y vuelve a intentarlo.</p><button className="btn" onClick={()=>{fail(false);again(v=>v+1)}}><RefreshCw/>Reintentar</button></>:<LoaderCircle className="spin" aria-label="Cargando"/>}</main>
}
createRoot(document.getElementById('root')!).render(<App/>)
