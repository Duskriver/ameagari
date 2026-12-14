// After Vite, inline the ES module and texture URLs to support file:// launches.
import fs from 'node:fs'
import path from 'node:path'
const html=fs.readFileSync('dist/index.html','utf8')
const jsPath=html.match(/<script[^>]+src="(.+?\.js)"/)[1]
const js=fs.readFileSync(path.join('dist',jsPath),'utf8')
const license=fs.readFileSync('node_modules/three/LICENSE','utf8')
const files={}
for(const name of fs.readdirSync('public/assets')){
  if(!name.match(/\.(jpg|png)$/))continue
  const mime=name.endsWith('png')?'png':'jpeg'
  files['./assets/'+name]='data:image/'+mime+';base64,'+fs.readFileSync('public/assets/'+name,'base64')
}
const module='<script type="module">\n/* '+license+' */\nwindow.embeddedAssets='+JSON.stringify(files)+';\n'+js.replaceAll('</script','<\\/script')+'\n</script>'
const single=html.replace(/<script[^>]+src=".+?\.js"><\/script>/,()=>module)
fs.writeFileSync('../雨上がり.html',single)
