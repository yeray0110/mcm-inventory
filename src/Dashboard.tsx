import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Check, ChevronDown, CircleAlert, CloudCheck, CloudOff, Copy, Ellipsis, EyeOff, FileDown, FolderPlus, Images, LayoutGrid, List, ListFilter, LoaderCircle, MapPin, Menu, PackageOpen, Pencil, Plus, RefreshCw, Search, SearchX, Settings, Star, Trash2, X } from 'lucide-react'
import { applyChange, demo, empty, example, filterItems, fresh, newItem, type Catalog, type Change, type Item, type Scope, type Section, type Sort, type Store } from './model'
import type { DraftPhoto } from './photos'
import { Brand, Gallery, Modal, Photo, Tag, iconMap, message, plural } from './parts'
import { ItemForm, SectionForm } from './forms'

type Panel = {type:'settings'} | {type:'item'|'detail';item:Item} | {type:'section';section?:Section} | {type:'delete';op:Change}
const viewKey='mcm-inventory:view'
const hideKey='mcm-inventory:hideSamples'
function pref(key:string){try{return localStorage.getItem(key)}catch{return null}}
function remember(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* preferences are optional */}}
function exportList(catalog:Catalog){
  const csv=(v:string|number)=>{const s=String(v);return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
  const rows=[['Artículo','Sección','Cantidad','Ubicación','Notas','Favorito','Fotos'],...catalog.items.map(i=>[
    i.name,catalog.sections.find(s=>s.id===i.section_id)?.name||'',i.quantity,i.location,i.notes,+i.favorite,i.photos.length
  ])]
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(csv).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='Mi-inventario.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
}
export default function Dashboard({store}:{store:Store}){
  const [data,setData]=useState<Catalog|null>(null)
  const [samples,setSamples]=useState(demo)
  const [hidden,hide]=useState(false)
  const [scope,setScope]=useState<Scope>('all')
  const [term,search]=useState(''),[sort,order]=useState<Sort>('new')
  const [list,setList]=useState(false),[nav,toggleNav]=useState(false)
  const [panel,setPanel]=useState<Panel|null>(null)
  const [notice,notify]=useState(''),[offline,connection]=useState(''),[failed,fail]=useState('')
  const [working,lock]=useState(false),[syncing,sync]=useState(false)
  const seq=useRef(0),writing=useRef(false)
  const searchBox=useRef<HTMLInputElement>(null)
  const reload=useCallback(async(manual=false)=>{
    if(writing.current)return
    const ticket=++seq.current
    if(manual)sync(true)
    try {
      const now=await store.read()
      if(ticket===seq.current){setData(now);connection('');if(manual)notify('Inventario actualizado')}
    }catch(e){if(ticket===seq.current)connection(message(e))}
    finally{if(ticket===seq.current)sync(false)}
  },[store])
  useEffect(()=>{
    setList(pref(viewKey)==='list')
    hide(pref(hideKey)==='1')
    void reload()
    const refresh=()=>{if(!document.hidden)void reload()}
    const timer=setInterval(refresh,30000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('focus',refresh)
    window.addEventListener('online',refresh)
    return ()=>{seq.current++;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh);window.removeEventListener('focus',refresh)}
  },[reload])
  useEffect(()=>{
    if(!notice)return
    const id=setTimeout(()=>notify(''),3000)
    return ()=>clearTimeout(id)
  },[notice])
  useEffect(()=>{
    function keyboard(e:KeyboardEvent){
      if(panel)return
      if(e.key==='Escape'){toggleNav(false);search('')}
      if((e.key==='/'&&document.activeElement!==searchBox.current)||((e.metaKey||e.ctrlKey)&&e.key==='k')){
        e.preventDefault();searchBox.current?.focus()
      }
    }
    window.addEventListener('keydown',keyboard)
    return ()=>window.removeEventListener('keydown',keyboard)
  },[panel])
  const showing=!!data && !hidden && !data.items.length && !data.sections.length
  const catalog=showing?samples:data||empty()
  const selected=catalog.sections.find(s=>s.id===scope)
  const activeScope=selected?selected.id:scope==='stars'?'stars':'all'
  const shown=useMemo(()=>filterItems(catalog,activeScope,term,sort),[catalog,activeScope,term,sort])
  const total=shown.reduce((sum,i)=>sum+i.quantity,0)
  const sectionMap=useMemo(()=>new Map(catalog.sections.map(s=>[s.id,s])),[catalog.sections])
  const title=selected?.name || (activeScope==='stars'?'Favoritos':'Mi inventario')
  function navigate(id:Scope){setScope(id);search('');toggleNav(false);window.scrollTo(0,0)}
  function open(next:Panel|null){setPanel(next);toggleNav(false);fail('')}
  function close(){open(null)}
  function view(asList:boolean){setList(asList);remember(viewKey,asList?'list':'grid')}
  function hideSamples(on:boolean){hide(on);remember(hideKey,on?'1':'0');navigate('all')}
  function createItem(){open({type:'item',item:{...newItem(selected?.id||null),favorite:activeScope==='stars'}})}
  function createSection(){open({type:'section'})}
  async function commit(op:Change,base=data){
    if(!base || writing.current)throw new Error('Espera a que termine el guardado.')
    writing.current=true;seq.current++;sync(false);lock(true)
    try {
      const next=applyChange(base,op)
      await store.write(op)
      setData(next);hide(true);remember(hideKey,'1');connection('')
    }finally{
      writing.current=false;lock(false)
      void reload()
    }
  }
  async function saveSection(s:Section){
    await commit({type:'section',row:s})
    close();navigate(s.id);notify(s.revision?'Sección actualizada':'Sección creada')
  }
  async function saveItem(item:Item,photos:DraftPhoto[]){
    const uploaded:string[]=[]
    const old=data?.items.find(i=>i.id===item.id)?.photos||[]
    let target=item
    if(!data)return
    // Choosing a suggested section creates only that section, never the sample items.
    const suggested=samples.sections.find(s=>s.id===item.section_id)
    if(suggested){
      let real=data.sections.find(s=>s.name===suggested.name)
      if(!real){
        real={...fresh(),icon:suggested.icon,color:suggested.color,name:suggested.name}
        await commit({type:'section',row:real})
      }
      target={...item,section_id:real.id}
    }
    try{
      for(const p of photos) if(p.blob){await store.upload(p.key,p.blob);uploaded.push(p.key)}
      await commit({type:'item',row:target},suggested?await store.read():data)
    }catch(err){
      // Both backends reject deletion of a photo attached to a saved item.
      if(uploaded.length)await store.discard(uploaded).catch(()=>{})
      throw err
    }
    close()
    navigate(activeScope==='stars'&&target.favorite?'stars':activeScope==='all'?'all':target.section_id||'all')
    notify(item.revision?'Artículo actualizado':'Artículo guardado')
    const removed=old.filter(k=>!item.photos.includes(k))
    if(removed.length)await store.discard(removed).catch(()=>notify('Guardado. Algunas fotos antiguas no se pudieron retirar.'))
  }
  async function favorite(item:Item){
    const changed={...item,favorite:!item.favorite}
    try{
      if(example(item.id))setSamples(prev=>({...prev,items:prev.items.map(i=>i.id===item.id?changed:i)}))
      else await commit({type:'item',row:changed})
      if(panel?.type==='detail')close()
      notify(changed.favorite?'Añadido a favoritos':'Eliminado de favoritos')
    }catch(e){if(panel)fail(message(e));else notify(message(e))}
  }
  function confirm(op:Change){open({type:'delete',op:{...op,remove:true}})}
  async function remove(op:Change){
    try{
      await commit(op);close()
      if(op.type==='section'){navigate('all');notify('Sección eliminada')}
      else {
        notify('Artículo eliminado')
        await store.discard(op.row.photos).catch(()=>notify('Artículo eliminado. No se pudieron retirar todas las fotos.'))
      }
    }catch(e){fail(message(e))}
  }
  async function copyLink(){
    try{
      await navigator.clipboard.writeText(window.location.href)
      close();notify('Enlace privado copiado')
    }catch{fail('Copia el enlace completo de la barra de direcciones.')}
  }
  const personal=store.account.includes('@')?store.account.split('@')[0]:store.account
  const initials=personal.trim().split(/[. _-]+/).slice(0,2).map(t=>t.slice(0,1)).join('').toUpperCase()
  const status=store.kind==='preview'?'Sin guardar':offline?'Sin conexión':working?'Guardando…':syncing?'Actualizando…':'Sincronizado'
  function sideContent(){
    return <>
      <div className="brand-row"><Brand/><button className="ic mobile" aria-label="Cerrar menú" onClick={()=>toggleNav(false)}><X/></button></div>
      <nav>
        <button className={'nav-tab '+(activeScope==='all'?'current':'')} onClick={()=>navigate('all')}>
          <Box/><span>Todo el inventario</span><small>{catalog.items.length}</small>
        </button>
        <button className={'nav-tab '+(activeScope==='stars'?'current':'')} onClick={()=>navigate('stars')}>
          <Star/><span>Favoritos</span><small>{catalog.items.filter(x=>x.favorite).length}</small>
        </button>
        <div className="section-heading">Secciones<button className="ic" title="Nueva sección" aria-label="Crear sección" onClick={createSection}><Plus size={19}/></button></div>
        {catalog.sections.map(s=>{
          const Symbol=iconMap[s.icon]||iconMap.folder
          return <button key={s.id} className={'nav-tab category '+s.color+(activeScope===s.id?' current':'')} onClick={()=>navigate(s.id)}>
            <Symbol/><span>{s.name}</span><small>{catalog.items.filter(i=>i.section_id===s.id).length}</small>
          </button>
        })}
        <button className="nav-tab extra-section" onClick={createSection}><Plus/><span>Nueva sección</span></button>
      </nav>
      <div className="account-zone">
        {showing&&<button className="nav-tab minor" onClick={()=>hideSamples(true)}><EyeOff/><span>Ocultar ejemplos</span></button>}
        <button className="nav-tab minor" onClick={()=>open({type:'settings'})}><Settings/><span>Ajustes</span></button>
        <button className="profile" onClick={()=>open({type:'settings'})}>
          <span className="avatar">{initials||'Y'}</span>
          <span className="profile-info"><b>{personal}</b><small>{offline||store.kind==='preview'?<CloudOff size={15}/>:<CloudCheck size={15}/>}{status}</small></span>
          <Ellipsis size={18}/>
        </button>
      </div>
    </>
  }
  if(!data)return <main className="center"><Brand/>{offline?<><p role="alert">{offline}</p><button className="btn" onClick={()=>void reload(true)}><RefreshCw/>Reintentar</button></>:<LoaderCircle className="spin" aria-label="Cargando inventario"/>}</main>
  const selectedItem=panel?.type==='detail'?panel.item:null
  return <div className="workspace">
    <aside className="sidebar desktop">{sideContent()}</aside>
    <div className="mobile-bar">
      <button aria-label="Abrir menú" className="ic" onClick={()=>toggleNav(true)}><Menu/></button><Brand/>
      <button className="avatar" onClick={()=>open({type:'settings'})} aria-label="Ajustes">{initials||'Y'}</button>
    </div>
    {nav&&<Modal close={()=>toggleNav(false)} extra="drawer" label="Navegación"><aside className="sidebar">{sideContent()}</aside></Modal>}
    <main className="main"><div className="content">
      {store.kind==='preview'&&<p className="banner"><CircleAlert size={18}/>Vista de ejemplo. Abre tu enlace privado para guardar los cambios.</p>}
      {offline&&<div className="banner" role="alert"><CloudOff size={18}/>{offline}<button onClick={()=>void reload(true)}>Reintentar</button></div>}
      <header className="top">
        <div className="headline"><div className="title"><h1>{title}</h1>
          {!!selected&&!showing&&<button className="ic" onClick={()=>open({type:'section',section:selected})} aria-label="Editar sección" title="Editar sección"><Pencil size={18}/></button>}
        </div>
        <p>{plural(shown.length,'artículo','artículos')}{showing?' de ejemplo':''}<span>·</span>{!selected && activeScope!=='stars'&&!term?plural(catalog.sections.length,'sección','secciones'):plural(total,'unidad','unidades')}</p></div>
        <div className="actions">
          <button className="btn new-section" onClick={createSection}><FolderPlus/>Nueva sección</button>
          <button className="btn primary" onClick={createItem}><Plus strokeWidth={2.4}/><span>Añadir<span className="wide"> artículo</span></span></button>
        </div>
      </header>
      <div className="toolbar">
        <div className="search"><Search size={20}/><input ref={searchBox} value={term} aria-label="Buscar artículos" placeholder="Buscar artículos…" onChange={e=>search(e.target.value)}/>
          {term?<button className="ic" aria-label="Borrar búsqueda" onClick={()=>{search('');searchBox.current?.focus()}}><X size={17}/></button>:<kbd>/</kbd>}
        </div>
        <div className="sort-wrap"><ListFilter size={19}/><select aria-label="Ordenar artículos" value={sort} onChange={e=>order(e.target.value as Sort)}>
          <option value="new">Más recientes</option><option value="old">Más antiguos</option><option value="name">Nombre A–Z</option><option value="qty">Más unidades</option>
        </select><ChevronDown size={16}/></div>
        <div className="views" role="group" aria-label="Vista">
          <button aria-label="Cuadrícula" className="ic" aria-pressed={!list} onClick={()=>view(false)}><LayoutGrid size={19}/></button>
          <button aria-label="Lista" className="ic" aria-pressed={list} onClick={()=>view(true)}><List size={21}/></button>
        </div>
      </div>
      <div className="rail">
        <button className={activeScope==='all'?'on':''} onClick={()=>navigate('all')}>Todo</button>
        {catalog.sections.map(s=>{const Symbol=iconMap[s.icon]||iconMap.folder;return <button className={s.color+(activeScope===s.id?' on':'')} key={s.id} onClick={()=>navigate(s.id)}><Symbol size={17}/>{s.name}</button>})}
        <button onClick={createSection}><Plus size={16}/>Nueva sección</button>
      </div>
      {shown.length>0 ? <div className={list?'list':'grid'}>
        {shown.map(i=><article key={i.id} className="card">
          <button className="card-open" onClick={()=>open({type:'detail',item:i})} aria-label={'Ver '+i.name}>
            <span className="cover">
              <Photo id={i.photos[0]} store={store} alt=""/>
              {i.photos.length>1 && <span className="badge"><Images size={14}/>{i.photos.length}</span>}
            </span>
            <span className="caption"><b title={i.name}>{i.name}</b>
              <span className="meta"><Tag section={sectionMap.get(i.section_id||'')}/><span className="units">{plural(i.quantity,'ud.','uds.')}</span></span>
              {list&&i.location&&<span className="loc"><MapPin size={15}/>{i.location}</span>}
            </span>
          </button>
          <button type="button" className={'ic fav '+(i.favorite?'starred':'')} disabled={working} aria-pressed={i.favorite} aria-label={'Favorito · '+i.name} onClick={()=>void favorite(i)}><Star fill={i.favorite?'currentColor':'none'} size={17}/></button>
          <button className="ic edit-shortcut" title={showing?'Ver ejemplo':'Editar artículo'} aria-label={(showing?'Detalles de ':'Editar ')+i.name} onClick={()=>open({type:showing?'detail':'item',item:i})}><Ellipsis size={20}/></button>
        </article>)}
      </div> : <section className="empty">
        <span className="empty-ic">{term?<SearchX/>:activeScope==='stars'?<Star/>:<PackageOpen/>}</span>
        <h2>{term?'No hay resultados':activeScope==='stars'?'Todavía no tienes favoritos':selected?'Esta sección está vacía':'Tu inventario está vacío'}</h2>
        <p>{term?'Prueba con otro nombre, ubicación o sección.':activeScope==='stars'?'Toca la estrella de un artículo para verlo aquí.':'Añade un artículo con sus fotos, cantidad y ubicación.'}</p>
        {term?<button className="btn" onClick={()=>search('')}>Borrar búsqueda</button>:activeScope==='stars'?<button className="btn" onClick={()=>navigate('all')}>Ver inventario</button>:<div className="actions">
          {!selected&&<button className="btn" onClick={createSection}><FolderPlus/>Nueva sección</button>}<button className="btn primary" onClick={createItem}><Plus/>Añadir artículo</button>
        </div>}
      </section>}
      {showing&&<button className="flat hide-examples" onClick={()=>hideSamples(true)}><EyeOff size={17}/>Ocultar ejemplos</button>}
    </div></main>
    {panel?.type==='section'&&<SectionForm section={panel.section} close={close} save={saveSection}
      remove={panel.section?()=>confirm({type:'section',row:panel.section!}):undefined}/>}
    {panel?.type==='item'&&<ItemForm key={panel.item.id} item={panel.item} store={store} sections={catalog.sections} close={close} save={saveItem}
      makeSection={async s=>{await commit({type:'section',row:s})}} remove={panel.item.revision?()=>confirm({type:'item',row:panel.item}):undefined}/>}
    {selectedItem&&<Modal label={selectedItem.name} close={close} extra="detail">
      <Gallery item={selectedItem} store={store}/>
      <div className="detail-content">
        <Tag section={sectionMap.get(selectedItem.section_id||'')}/>
        <h2>{selectedItem.name}</h2>
        <div className="facts"><span><Box size={18}/>{plural(selectedItem.quantity,'unidad','unidades')}</span>
          {selectedItem.location&&<span><MapPin size={18}/>{selectedItem.location}</span>}</div>
        {selectedItem.notes&&<p className="notes">{selectedItem.notes}</p>}
        {example(selectedItem.id)&&<p className="notice">Este artículo es un ejemplo. Los ejemplos desaparecen al crear tu primer artículo o sección.</p>}
        {failed&&<p className="error" role="alert">{failed}</p>}
        <footer>
          <button className={'btn ic '+(selectedItem.favorite?'golden':'')} disabled={working} aria-label="Favorito" onClick={()=>void favorite(selectedItem)}><Star fill={selectedItem.favorite?'currentColor':'none'}/></button>
          {!example(selectedItem.id)?<>
            <button className="btn ic red push" aria-label="Eliminar artículo" onClick={()=>confirm({type:'item',row:selectedItem})}><Trash2/></button>
            <button className="btn primary" onClick={()=>open({type:'item',item:selectedItem})}><Pencil/>Editar artículo</button>
          </>:<button className="btn primary" onClick={createItem}><Plus/>Añadir artículo</button>}
        </footer>
      </div>
    </Modal>}
    {panel?.type==='delete'&&<Modal label="Confirmar eliminación" close={close} locked={working} extra="small">
      <h2>¿Eliminar {panel.op.type==='item'?'artículo':'sección'}?</h2>
      <p>Se eliminará «{panel.op.row.name}»{panel.op.type==='item'&&panel.op.row.photos.length?' y sus fotos':''}. Esta acción no se puede deshacer.</p>
      {failed&&<p className="error" role="alert">{failed}</p>}
      <footer><button disabled={working} className="btn" onClick={close}>Cancelar</button><button className="btn danger" disabled={working} onClick={()=>void remove(panel.op)}>Eliminar</button></footer>
    </Modal>}
    {panel?.type==='settings'&&<Modal label="Ajustes" close={close} extra="small">
      <h2>Ajustes</h2>
      <b>{store.account}</b>
      <p>{store.kind==='supabase'?'Tus artículos y fotos se guardan en Supabase. Guarda tu enlace privado para abrir el inventario desde otro dispositivo. Cualquiera que lo tenga puede ver y editar el inventario.':'Vista temporal. Los cambios se perderán al recargar la página.'}</p>
      <div className="settings-actions">
        {store.kind==='supabase'&&<button className="btn" onClick={()=>void copyLink()}><Copy/>Copiar enlace privado</button>}
        {store.kind!=='preview'&&<button className="btn" disabled={syncing} onClick={()=>{close();void reload(true)}}><RefreshCw/>Actualizar ahora</button>}
        {!data.items.length&&!data.sections.length&&<button className="btn" onClick={()=>{hideSamples(!hidden);close()}}><EyeOff/>{hidden?'Ver ejemplos':'Ocultar ejemplos'}</button>}
        {!!data.items.length&&<button className="btn" onClick={()=>exportList(data)}><FileDown/>Exportar lista CSV sin fotos</button>}
      </div>
      {failed&&<p className="error">{failed}</p>}
    </Modal>}
    {notice&&<div role="status" className="toast"><Check size={18}/>{notice}</div>}
  </div>
}
