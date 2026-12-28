export const colors = ['purple','blue','green','orange','pink','teal','gold','gray'] as const
export const icons = ['audio','camera','guitar','laptop','box','cable','tool','home','shirt','book','star','folder'] as const
export const maxPhotos = 8
export const maxPhotoBytes = 5_242_880
export const uidPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
export const photoPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.jpg$/
export const conflict = 'Otro dispositivo ha modificado estos datos. Cierra el formulario y vuelve a abrirlo para ver los cambios.'
type Base = { id: string; name: string; revision: number; created_at: string }
export type Section = Base & { color: typeof colors[number]; icon: typeof icons[number] }
export type Item = Base & {
  quantity: number; location: string; notes: string; section_id: string | null
  favorite: boolean; photos: string[]
}
export type Catalog = { items: Item[]; sections: Section[] }
export type Change =
  | { type: 'item'; row: Item; remove?: boolean }
  | { type: 'section'; row: Section; remove?: boolean }
export interface Store {
  kind: 'supabase' | 'preview'
  account: string
  read(): Promise<Catalog>
  write(change: Change): Promise<void>
  upload(key: string, blob: Blob): Promise<void>
  photo(key: string): Promise<Blob>
  discard(keys: string[]): Promise<void>
}
export type Sort = 'new' | 'name' | 'qty' | 'old'
export type Scope = 'all' | 'stars' | string
export const fresh = () => ({id: crypto.randomUUID(), name: '', revision: 0, created_at: new Date().toISOString()})
export const newItem = (section_id: string|null): Item => ({
  ...fresh(), section_id, photos: [], notes: '', location: '', quantity: 1, favorite: false,
})
export const empty = (): Catalog => ({sections: [], items: []})
export const example = (id: string) => id.startsWith('demo-')
export const fold = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
export function filterItems(data: Catalog, scope: Scope, term: string, sort: Sort) {
  const sections = new Map(data.sections.map(s=>[s.id, s.name]))
  const words = fold(term).split(/\s+/)
  return data.items.filter(i => {
    if(scope === 'stars' ? !i.favorite : scope !== 'all' && i.section_id !== scope) return false
    const haystack = fold([i.name, i.notes, i.location, sections.get(i.section_id ?? '')].join(' '))
    return words.every(w=>haystack.includes(w))
  }).sort((a,b) => {
    if (sort==='name') return a.name.localeCompare(b.name,'es',{numeric:true})
    if (sort==='qty') return b.quantity-a.quantity
    return (Date.parse(b.created_at)-Date.parse(a.created_at))*(sort==='new'?1:-1)
  })
}
function check(ok: unknown, text = 'Datos no válidos.') : asserts ok { if (!ok) throw new Error(text) }
function validText(v: unknown, max: number) { return typeof v==='string' && v.length<=max }
// Apply one change to the last known version, keeping unmodified rows untouched.
export function applyChange(data: Catalog, op: Change): Catalog {
  check(op && ['item','section'].includes(op.type) && op.row)
  const row = op.row
  check(typeof row.id==='string' && uidPattern.test(row.id))
  const prev = (op.type==='item' ? data.items : data.sections).find(r=>r.id===row.id)
  check(prev ? prev.revision===row.revision : !op.remove && row.revision===0, conflict)
  if(op.remove) {
    if(op.type==='section'){
      check(!data.items.some(i=>i.section_id===row.id),'Mueve los artículos a otra sección antes de eliminar esta.')
      return {...data, sections:data.sections.filter(s=>s.id!==row.id)}
    }
    return {...data,items:data.items.filter(i=>i.id!==row.id)}
  }
  check(validText(row.name,op.type==='section'?60:120) && row.name.trim(),'Escribe un nombre.')
  const base = {id: row.id, name: row.name.trim(), revision: row.revision+1, created_at: prev?.created_at ?? new Date().toISOString()}
  if(op.type==='section'){
    const {icon,color}=op.row
    check(icons.includes(icon) && colors.includes(color))
    check(!data.sections.some(s=>s.id!==row.id && fold(s.name)===fold(row.name)),'Ya existe una sección con ese nombre.')
    const updated = {...base,icon,color}
    return {...data, sections: prev ? data.sections.map(s=>s.id===row.id?updated:s) : [...data.sections,updated]}
  }
  const {section_id,quantity,location,notes,favorite,photos} = op.row
  check(section_id===null || data.sections.some(s=>s.id===section_id),'Elige una sección disponible.')
  check(Number.isInteger(quantity) && quantity >= 0 && quantity<=999999,'La cantidad debe ser un número entero entre 0 y 999999.')
  check(validText(location,120)&&validText(notes,3000)&&typeof favorite==='boolean')
  check(Array.isArray(photos) && photos.length<=maxPhotos && photos.every(p=>typeof p==='string' && photoPattern.test(p)) && new Set(photos).size===photos.length,'Hay fotos no válidas.')
  const item = {...base,section_id,quantity,location,notes,favorite,photos}
  return {...data, items: [item,...data.items.filter(i=>i.id!==row.id)]}
}
export function demo(): Catalog {
  const sections = ([
    ['Audio','purple','audio'], ['Fotografía','blue','camera'],
    ['Instrumentos','green','guitar'], ['Informática','orange','laptop'],
  ] as const).map(([name,color,icon],n)=>({id:'demo-s'+n,revision:0,created_at:'',name,color,icon}))
  const items = ([
    ['Sony WH-1000XM4',0,1,'Estudio'], ['Fujifilm X-T5',1,1,'Mochila de cámara'],
    ['Stratocaster',2,1,'Sala de ensayo'], ['Scarlett 2i2',0,1,'Escritorio'],
    ['MacBook Pro',3,1,'Escritorio'], ['Shure SM58',0,3,'Sala de ensayo'],
    ['Teclado MIDI',2,1,'Estudio'], ['Objetivo 70–200 mm',1,1,'Mochila de cámara'],
    ['Altavoz portátil',0,2,'Estudio']
  ] as const).map(([name,idx,quantity,location],n)=>({
    id:'demo-'+n, name, section_id:sections[idx].id, favorite:n===1||n===5, quantity, location,
    notes:'', photos:['demo-'+(n+1)], revision:0,created_at:new Date(Date.UTC(2026,0,20-n)).toISOString()
  }))
  return {items,sections}
}
