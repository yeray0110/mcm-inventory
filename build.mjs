// GitHub Pages serves the generated docs/ directory on feature/inventario.
import {build} from 'vite'
import {readFile,writeFile} from 'node:fs/promises'
await build({build:{outDir:'docs',assetsDir:'',emptyOutDir:true}})
const html=await readFile('docs/index.html','utf8')
if(!html.includes('src="./') || html.includes('src="/src/')) throw Error('Invalid Pages entry point')
await writeFile('docs/.nojekyll','\n')
