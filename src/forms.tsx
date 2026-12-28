import {useEffect, useRef, useState, type FormEvent} from 'react'
import {Check, ChevronDown, ImagePlus, LoaderCircle, Minus, Plus, Star, Trash2, X} from 'lucide-react'
import {colors, example, fresh, icons, maxPhotos, type Item, type Section, type Store} from './model'
import {preparePhoto, type DraftPhoto} from './photos'
import {iconMap, message, Modal, Photo} from './parts'

export function SectionForm({section,save,close,remove}:{section?:Section;save:(s:Section)=>Promise<void>;close:()=>void;remove?:()=>void}){
  const [data,update]=useState<Section>(()=>section || {...fresh(),icon:'folder',color:'blue'})
  const [busy,lock]=useState(false),[error,fail]=useState('')
  const heading=section?'Editar sección':'Nueva sección'
  const Icon=iconMap[data.icon]||iconMap.folder
  async function send(e:FormEvent){
    e.preventDefault()
    if(busy)return
    lock(true);fail('')
    try {await save({...data,name:data.name.trim()})}
    catch(err){fail(message(err))}finally{lock(false)}
  }
  return <Modal label={heading} close={close} locked={busy} extra="edit small">
    <form onSubmit={send}>
      <h2>{heading}</h2>
      <div className="section-name">
        <span className={'section-swatch '+data.color}><Icon size={24}/></span>
        <input aria-label="Nombre de la sección" data-initial required maxLength={60} placeholder="Nombre de la sección" value={data.name} onChange={e=>update({...data,name:e.target.value})}/>
      </div>
      <fieldset><legend>Color</legend><div className="choices">
        {colors.map((c,i)=><button key={c} type="button" aria-label={['Morado','Azul','Verde','Naranja','Rosa','Turquesa','Amarillo','Gris'][i]} aria-pressed={data.color===c}
          className={'color-choice '+c} onClick={()=>update({...data,color:c})}>{data.color===c&&<Check size={17} strokeWidth={3}/>}</button>)}
      </div></fieldset>
      <fieldset><legend>Icono</legend><div className="icon-choices">
        {icons.map((key,i)=>{const Symbol=iconMap[key];return <button type="button" key={key} aria-pressed={data.icon===key} className={'ic '+data.color}
          aria-label={['Audio','Fotografía','Instrumentos','Informática','Caja','Cables','Herramientas','Casa','Ropa','Libros','Estrella','Carpeta'][i]}
          onClick={()=>update({...data,icon:key})}><Symbol size={21}/></button>})}
      </div></fieldset>
      {error&&<p className="error" role="alert">{error}</p>}
      <footer>
        {remove && <button type="button" className="ic red push" title="Eliminar sección" aria-label="Eliminar sección" disabled={busy} onClick={remove}><Trash2 size={19}/></button>}
        <button type="button" className="btn" onClick={close} disabled={busy}>Cancelar</button>
        <button className="btn primary" disabled={busy||!data.name.trim()}>{busy?'Guardando…':section?'Guardar cambios':'Crear sección'}</button>
      </footer>
    </form>
  </Modal>
}

export function ItemForm({item,sections,store,save,makeSection,close,remove}:{
  item:Item;sections:Section[];store:Store;save:(item:Item,photos:DraftPhoto[])=>Promise<void>
  makeSection:(s:Section)=>Promise<void>;close:()=>void;remove?:()=>void
}){
  const [data,update]=useState<Item>(item)
  const [quantity,setQuantity]=useState(String(item.quantity))
  const [photos,setPhotos]=useState<DraftPhoto[]>(()=>item.photos.map(key=>({key})))
  const [busy,lock]=useState(''),[error,fail]=useState('')
  const [creating,show]=useState(false), [drag,highlight]=useState(false)
  const urls=useRef(new Set<string>()), upload=useRef<HTMLInputElement>(null)
  const heading=item.revision?'Editar artículo':'Añadir artículo'
  useEffect(()=>{const active=urls.current;return ()=>active.forEach(u=>URL.revokeObjectURL(u))},[])
  async function pick(files:File[]){
    if(!files.length || busy)return
    if(files.length+photos.length>maxPhotos){fail('Elige hasta '+maxPhotos+' fotos por artículo.');return}
    lock('Preparando fotos…'); fail('')
    try{
      for(const file of files){
        const photo=await preparePhoto(file)
        urls.current.add(photo.url!)
        setPhotos(prev=>[...prev,photo])
      }
    }catch(err){fail(message(err))}finally{lock('')}
  }
  async function send(e:FormEvent){
    e.preventDefault()
    if(busy||!quantity)return
    lock('Guardando…');fail('')
    try{
      await save({...data,quantity:Number(quantity),name:data.name.trim(),location:data.location.trim(),notes:data.notes.trim(),photos:photos.map(p=>p.key)},photos)
    }catch(err){fail(message(err))}finally{lock('')}
  }
  const newDemo=sections.find(s=>s.id===data.section_id && example(s.id))
  return <Modal label={heading} close={close} locked={!!busy} extra="edit">
    <form onSubmit={send}>
      <h2>{heading}</h2>
      <fieldset disabled={!!busy} className="entry">
        <input type="file" ref={upload} hidden multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,.heic,.heif" onChange={e=>{void pick(Array.from(e.target.files||[]));e.target.value=''}}/>
        <div className={'photos '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();highlight(true)}} onDragLeave={()=>highlight(false)}
          onDrop={e=>{e.preventDefault();highlight(false);void pick(Array.from(e.dataTransfer.files))}}>
          {photos.map((p,i)=><div key={p.key} className="thumb">
            <button type="button" title={i?'Usar como portada':'Portada'} aria-label={'Usar foto '+(i+1)+' como portada'} onClick={()=>setPhotos([p,...photos.filter(v=>v!==p)])}>
              {p.url?<img className="product" src={p.url} alt=""/>:<Photo store={store} id={p.key}/>}
            </button>
            {!i&&<span>Portada</span>}
            <button type="button" className="ic" aria-label={'Quitar foto '+(i+1)} onClick={()=>setPhotos(photos.filter(v=>v!==p))}><X size={14}/></button>
          </div>)}
          {photos.length<maxPhotos && <button type="button" className={'drop '+(!photos.length?'big':'')} onClick={()=>upload.current?.click()}>
            <ImagePlus size={photos.length?22:29}/>{!photos.length?<><b>Subir fotos</b><small>Elige o arrastra hasta {maxPhotos} fotos</small></>:<small>Añadir</small>}
          </button>}
        </div>
        {photos.length>1&&<small>Toca una foto para usarla como portada.</small>}
        <label>Nombre del artículo<input data-initial required maxLength={120} placeholder="Ej. Micrófono inalámbrico" value={data.name} onChange={e=>update({...data,name:e.target.value})}/></label>
        <div className="form-row">
          <label>Sección<div className="select-wrap"><select value={data.section_id||''} onChange={e=>{
            const id=e.target.value
            if(id==='create')show(true)
            else update({...data,section_id:id||null})
          }}>
            <option value="">Sin sección</option>
            {sections.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
            <option value="create">+ Nueva sección</option>
          </select><ChevronDown size={17}/></div></label>
          <label>Cantidad<div className="step">
            <button aria-label="Restar una unidad" type="button" onClick={()=>setQuantity(String(Math.max(0,Number(quantity)-1)))}><Minus size={17}/></button>
            <input type="number" aria-label="Cantidad" inputMode="numeric" min={0} max={999999} step={1} value={quantity} required onChange={e=>setQuantity(e.target.value)}/>
            <button aria-label="Sumar una unidad" type="button" onClick={()=>setQuantity(String(Math.min(999999,Number(quantity)+1)))}><Plus size={17}/></button>
          </div></label>
        </div>
        {newDemo&&<small>Se creará la sección «{newDemo.name}» con tu artículo.</small>}
        <label>Ubicación <span>(opcional)</span><input maxLength={120} placeholder="Ej. Estantería del estudio" value={data.location} onChange={e=>update({...data,location:e.target.value})}/></label>
        <label>Notas <span>(opcional)</span><textarea maxLength={3000} rows={2} placeholder="Modelo, número de serie, estado…" value={data.notes} onChange={e=>update({...data,notes:e.target.value})}/></label>
        <button type="button" className={'flat favorite-text '+(data.favorite?'golden':'')} aria-pressed={data.favorite} onClick={()=>update({...data,favorite:!data.favorite})}>
          <Star size={18} fill={data.favorite?'currentColor':'none'}/>{data.favorite?'En favoritos':'Marcar como favorito'}
        </button>
      </fieldset>
      {error&&<p role="alert" className="error">{error}</p>}
      <footer>
        {remove&&<button type="button" className="ic red push" title="Eliminar artículo" aria-label="Eliminar artículo" onClick={remove} disabled={!!busy}><Trash2 size={19}/></button>}
        <button type="button" className="btn" onClick={close} disabled={!!busy}>Cancelar</button>
        <button className="btn primary" disabled={!!busy||!data.name.trim()||!quantity}>{busy?<><LoaderCircle size={17} className="spin"/>{busy}</>:item.revision?'Guardar cambios':'Guardar artículo'}</button>
      </footer>
    </form>
    {creating&&<SectionForm close={()=>show(false)} save={async section=>{await makeSection(section);update({...data,section_id:section.id});show(false)}}/>}
  </Modal>
}
