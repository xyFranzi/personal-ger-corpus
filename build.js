// Only the application shell belongs on the public site.
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const files = [
  'index.html', 'style.css', 'app.js', 'archive.js', 'icons.js',
  'manifest.webmanifest', 'berlin.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'
]
const worker = fs.readFileSync('sw.js', 'utf8')
const hash = createHash('sha256').update(worker)
fs.mkdirSync('dist', {recursive:true})
for (const name of files) {
  const contents = fs.readFileSync(name)
  hash.update(name).update(contents)
  fs.writeFileSync(path.join('dist',name),contents)
}
const version = hash.digest('hex').slice(0,16)
if (!worker.includes("const version='local'")) throw Error('Missing service worker version marker')
fs.writeFileSync('dist/sw.js',worker.replace("const version='local'", "const version='"+version+"'"))
console.log('Built Wortheft', version)
