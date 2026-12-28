import type { SupabaseClient, User } from '@supabase/supabase-js'
import { conflict, photoPattern, type Store, type Section, type Item } from './model'

function dbError(error: {code?:string}) {
  if (error.code==='23505') return new Error('Ya existe ese registro. Comprueba el nombre de la sección.')
  if (error.code==='23503') return new Error('Comprueba que la sección existe y que está vacía antes de eliminarla.')
  if (error.code==='42501') return new Error('Sin permiso para esta operación. Recarga la página.')
  if (error.code==='PGRST205') return new Error('Falta instalar las tablas del inventario en Supabase.')
  return new Error('No se pudo acceder al inventario. Comprueba tu conexión e inténtalo de nuevo.')
}
export function supabaseStore(db:SupabaseClient,user:User):Store {
  const storage = db.storage.from('inventory-photos')
  const path = (key:string) => {
    if(!photoPattern.test(key)) throw new Error('Identificador de foto no válido.')
    return user.id+'/'+key
  }
  async function rows<T>(table: string, columns: string): Promise<T[]> {
    const all: T[] = []
    for (;;) {
      const {data,error}=await db.from(table).select(columns).eq('owner_id',user.id)
        .order('created_at').order('id').range(all.length,all.length+499)
      if (error) throw dbError(error)
      all.push(...data as unknown as T[])
      if (data.length<500) return all
    }
  }
  return {
    kind:'supabase', account:'MCM Inventory',
    async read(){
      const [sections,items]=await Promise.all([
        rows<Section>('inventory_sections','id,name,revision,created_at,color,icon'),
        rows<Item>('inventory_items','id,name,revision,created_at,section_id,quantity,notes,location,favorite,photos'),
      ])
      return {sections,items}
    },
    async write(op){
      const table=db.from(op.type==='item'?'inventory_items':'inventory_sections')
      const {id,revision,created_at:_,...values}=op.row
      const query=op.remove ? table.delete().eq('id',id).eq('revision',revision).eq('owner_id',user.id)
        : revision===0 ? table.insert({id,...values})
        : table.update(values).eq('id',id).eq('revision',revision).eq('owner_id',user.id)
      const {data,error}=await query.select('id')
      if(error) throw dbError(error)
      if(data.length!==1) throw new Error(conflict)
    },
    async upload(key,blob){
      const {error}=await storage.upload(path(key),blob,{contentType:'image/jpeg',upsert:false})
      if(error) throw new Error('No se pudo subir la foto a Supabase. Vuelve a intentarlo.')
    },
    async photo(key){
      const {data,error}=await storage.download(path(key))
      if(error) throw new Error('No se pudo abrir la foto.')
      return data
    },
    async discard(keys){
      if (!keys.length) return
      const {error}=await storage.remove(keys.map(path))
      if(error) throw new Error('No se pudieron retirar algunas fotos antiguas.')
    }
  }
}
