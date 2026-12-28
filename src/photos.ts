import { maxPhotoBytes } from './model'

export type DraftPhoto = {key:string; blob?:Blob; url?:string}
export async function preparePhoto(file: File): Promise<DraftPhoto> {
  if (file.size>32*1024*1024) throw new Error('Cada foto puede ocupar hasta 32 MB antes de comprimirla.')
  if (!/^image\/(jpe?g|png|webp|hei[cf]|avif)$/i.test(file.type) && !/\.(jpe?g|png|webp|hei[cf]|avif)$/i.test(file.name))
    throw new Error('Elige fotos en formato JPG, PNG, WebP, AVIF o HEIC compatible.')
  const temp=URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src=temp
    try {await image.decode()} catch {throw new Error('Este navegador no puede abrir la foto. Prueba con una copia en JPG o PNG.')}
    const scale=Math.min(1,1920/Math.max(image.naturalWidth,image.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
    const ctx=canvas.getContext('2d')
    if(!ctx) throw new Error('No se pudo procesar la foto.')
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.86))
    if(!blob || blob.size>maxPhotoBytes) throw new Error('La foto supera los 5 MB después de comprimirla.')
    return {key:crypto.randomUUID()+'.jpg',blob,url:URL.createObjectURL(blob)}
  } finally {URL.revokeObjectURL(temp)}
}
