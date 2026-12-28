import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}
const assets={}
for(const f of readdirSync('dist/client',{recursive:true})){
  const type=mime[extname(f)]
  if(type)assets['/'+f.replaceAll('\\','/')]=[type,readFileSync('dist/client/'+f).toString('base64')]
}
mkdirSync('dist/server',{recursive:true})
writeFileSync('dist/server/index.js',readFileSync('worker.mjs','utf8')+
  '\nconst assets='+JSON.stringify(assets)+';\nexport default {fetch:(request,env)=>serve(request,env,assets)};\n')
