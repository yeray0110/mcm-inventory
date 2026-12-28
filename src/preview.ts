import {applyChange, empty, type Store} from './model'
export function previewStore(): Store {
  let catalog = empty()
  const files = new Map<string,Blob>()
  return {
    kind:'preview',account:'Vista de prueba',
    async read(){return catalog},
    async write(op){catalog=applyChange(catalog,op)},
    async upload(key,file){files.set(key,file)},
    async photo(key){const photo=files.get(key); if(!photo) throw new Error('Foto no disponible.'); return photo},
    async discard(keys){keys.forEach(k=>files.delete(k))}
  }
}
