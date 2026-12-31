import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const read = (name, encoding = 'utf8') => readFile(join('dist', name), encoding)
const raw = await read('index.html')
const js = raw.match(/<script [^>]*src="(\.\/assets\/[^"]+\.js)"><\/script>/)
const css = raw.match(/<link [^>]*href="(\.\/assets\/[^"]+\.css)">/)
if (!js || !css) throw Error('Expected a Vite build with a single JS and CSS entry.')
const embedded = {}
for (const folder of ['textures', 'character', 'models']) {
  for (const name of await readdir(join('dist', folder))) {
    if (!/\.(jpg|png|webp|glb)$/.test(name)) continue
    const key = folder + '/' + name
    embedded[key] = await read(key, 'base64')
  }
}
const loader = `
globalThis.campusAssets=Object.create(null)
for(const [path,b64] of Object.entries(${JSON.stringify(embedded)})){
  // Decode only the campus being visited. Repeated uses share one object URL.
  Object.defineProperty(campusAssets,path,{enumerable:true,configurable:true,get(){
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
    const type=path.endsWith('.jpg')?'image/jpeg':path.endsWith('.png')?'image/png':path.endsWith('.webp')?'image/webp':'model/gltf-binary'
    const value=URL.createObjectURL(new Blob([bytes],{type}))
    Object.defineProperty(campusAssets,path,{value,enumerable:true})
    return value
  }})
}
`
const three = await readFile('node_modules/three/LICENSE', 'utf8')
const credits = await read('character/CREDITS.md')
const code = (await read(js[1])).replace(/<\/script/gi, '<\\/script')
const styles = await read(css[1])
const tower = 'data:image/svg+xml;base64,' + (await read('tower.svg', 'base64'))
const html = raw
  .replaceAll('./tower.svg', tower)
  .replace(css[0], () => '<style>' + styles + '</style>')
  .replace(js[0], () => '<script type="module">' + loader + '\n' + code + '</script>')
  .replace(
    '</body>',
    () =>
      '<template id="licenses">' +
      three +
      '\n' +
      credits +
      '\nTextures © Poly Haven, CC0. Map data © OpenStreetMap contributors, ODbL 1.0.' +
      '\nhttps://www.openstreetmap.org/copyright</template></body>',
  )
const out = 'dist/ZJU-Zhoushan.html'
await writeFile(out, html)
console.log('Offline edition:', out, (Buffer.byteLength(html) / 1024 / 1024).toFixed(1) + ' MiB')
if (process.argv.includes('--zhijiang')) {
  const campus = '浙江大学四校区漫游.html'
  await writeFile(campus, html.replace('<html ', '<html data-launch="?campus=zhijiang&amp;start=steps" '))
  console.log('之江校区直达版', campus)
}
