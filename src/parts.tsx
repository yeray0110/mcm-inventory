import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Box, Cable, Camera, ChevronLeft, ChevronRight, Folder, Guitar, Headphones, House, ImageOff, Laptop, Package, Shirt, Star, Wrench, X, type LucideIcon } from 'lucide-react'
import { example, icons, type Section, type Store, type Item } from './model'

export const iconMap: Record<typeof icons[number],LucideIcon> = {
  audio:Headphones, camera:Camera, guitar:Guitar, laptop:Laptop, box:Box, cable:Cable,
  tool:Wrench, home:House, shirt:Shirt, book:BookOpen, star:Star, folder:Folder
}
export const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many)
export const message=(error:unknown)=>error instanceof Error && !(error instanceof TypeError)
  ? error.message : 'No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.'

export function Brand(){
  return <span className="brand"><img src="./logo.svg" height="35" width="34" alt=""/><span className="wordmark">MCM <strong>INVENTORY</strong></span></span>
}
export function Tag({section}:{section?:Section}){
  return <span className={'tag '+(section?.color||'gray')}><i/>{section?.name||'Sin sección'}</span>
}
export function Photo({store,id,alt='',priority=false}:{store:Store;id?:string;alt?:string;priority?:boolean}){
  const ref=useRef<HTMLSpanElement>(null)
  const [state,set]=useState<{id:string;url?:string}>()
  const [retry,tryAgain]=useState(0)
  useEffect(()=>{
    if(!id || example(id)) return
    let gone=false,url:string|undefined
    const get=()=>store.photo(id).then(blob=>{
      if(!gone){
        url=URL.createObjectURL(blob)
        set({id,url})
      }
    }).catch(()=>{if(!gone)set({id})})
    let observer:IntersectionObserver|undefined
    if(priority || !ref.current || !('IntersectionObserver'in window)) void get()
    else {
      observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){observer?.disconnect(); void get()}
      },{rootMargin:'220px'})
      observer.observe(ref.current)
    }
    return ()=>{gone=true; observer?.disconnect(); if(url)URL.revokeObjectURL(url)}
  },[store,id,retry,priority])
  if(!id) return <span className="placeholder"><Package size={40} strokeWidth={1.3}/>Sin foto</span>
  const url=example(id)?'./ejemplos/'+id.substring(5)+'.webp':state?.id===id?state.url:undefined
  if(url) return <img className="product" src={url} decoding="async" alt={alt}/>
  if(state?.id===id) return <span className="placeholder" onClick={e=>{e.stopPropagation();set(undefined);tryAgain(v=>v+1)}}><ImageOff/>Reintentar</span>
  return <span ref={ref} className="placeholder shimmer" aria-label="Cargando foto"/>
}

export function Modal({close,children,label,extra='',locked=false}:{
  close:()=>void; children:ReactNode; label:string; extra?:string; locked?:boolean
}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    const toFocus=el.querySelector<HTMLElement>('[data-initial]')
    if(toFocus && matchMedia('(min-width:760px)').matches) toFocus.focus()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} aria-label={label} className={extra} onCancel={e=>{e.preventDefault();if(!locked)close()}}
    onClick={e=>{ if(!locked && e.target===ref.current && !extra.includes('edit'))close() }}>
    <div className="dialog-inner">
      <button type="button" className="ic dialog-close" aria-label="Cerrar" disabled={locked} onClick={close}><X size={20}/></button>
      {children}
    </div>
  </dialog>
}
export function Gallery({item,store}:{item:Item;store:Store}){
  const [index,move]=useState(0)
  const [zoom,open]=useState(false)
  const photos=item.photos,n=photos.length
  const controls=n>1&&<>
    <button className="ic prev" onClick={()=>move(v=>(v+n-1)%n)} aria-label="Foto anterior"><ChevronLeft/></button>
    <button className="ic next" onClick={()=>move(v=>(v+1)%n)} aria-label="Siguiente foto"><ChevronRight/></button>
    <span className="photo-count">{index+1} / {n}</span>
  </>
  return <>
    <div className="gallery">
      <button disabled={!n} className="enlarge" onClick={()=>open(true)} aria-label="Ampliar foto">
        <Photo store={store} id={photos[index]} alt={item.name} priority/>
      </button>{controls}
    </div>
    {zoom && <Modal extra="lightbox" label={item.name} close={()=>open(false)}>
      <Photo store={store} id={photos[index]} alt={item.name} priority/>{controls}
    </Modal>}
  </>
}
