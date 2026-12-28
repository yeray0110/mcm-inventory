import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@supabase/supabase-js'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import Dashboard from './Dashboard'
import { Brand, message } from './parts'
import { previewStore } from './preview'
import { supabaseStore } from './supabase'
import { openInventory } from './access'
import { project } from './project'
import type { Store } from './model'
import './style.css'

async function connect(): Promise<Store> {
  const session=await openInventory(location.hash,project)
  if(!session)return previewStore()
  const db=createClient(project.url,project.key,{
    auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}
  })
  const {data,error}=await db.auth.setSession(session)
  if(error || !data.user) throw new Error('La sesión ha caducado. Abre de nuevo el enlace privado.')
  return supabaseStore(db,data.user)
}
function App(){
  const [store,setStore]=useState<Store|null>(null)
  const [error,fail]=useState('')
  const [attempt,again]=useState(0)
  useEffect(()=>{
    let disposed=false
    connect().then(current=>{if(!disposed)setStore(current)}).catch(e=>{if(!disposed)fail(message(e))})
    return ()=>{disposed=true}
  },[attempt])
  if(store) return <Dashboard store={store}/>
  return <main className="center"><Brand/>{error?<><p role="alert">{error}</p><button className="btn" onClick={()=>{fail('');again(v=>v+1)}}><RefreshCw/>Reintentar</button></>:<LoaderCircle className="spin" aria-label="Cargando"/>}</main>
}
window.addEventListener('hashchange',()=>location.reload())
createRoot(document.getElementById('root')!).render(<App/>)
