const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const dom=new Map()
const document={
 querySelector(s){
 if(!dom.has(s))dom.set(s,{classList:{toggle(){}},showModal(){this.open=true},close(){this.open=false},remove(){},value:''})
 return dom.get(s)
 },documentElement:{classList:{toggle(){}}},addEventListener(){}
}
const sandbox={document,indexedDB:{open:()=>({})},localStorage:{},matchMedia:()=>({}),navigator:{},crypto,structuredClone,TextEncoder,TextDecoder,Blob,File,assert,scrollTo(){},setTimeout(){},clearTimeout(){},console}
sandbox.queueMicrotask=queueMicrotask
sandbox.localStorage.removeItem=function(key){delete this[key]}
const code=['icons','archive','app'].map(x=>fs.readFileSync(x+'.js','utf8')).join('\n')
vm.runInNewContext(code+'\n;('+test.toString()+')()',sandbox).catch(e=>{console.error(e);process.exitCode=1})
async function test(){
 let saved
 db={transaction(){
 const tx={objectStore(){return {
 get(){const req={result:saved};queueMicrotask(()=>{req.onsuccess();tx.oncomplete()});return req},
 put(record){saved=structuredClone(record)}
 }}}
 return tx
 }}
 render()
 assert.doesNotMatch(main.innerHTML,/id="list"/)
 assert.match(main.innerHTML,/id="composer"/)
 navigate('library')
 assert.match($('#list').innerHTML,/Plan/)
 assert.doesNotMatch(main.innerHTML,/id="composer"/)
 navigate('home')
 assert.match($('#calendar').innerHTML,/today/)
 draft.zh='你好';draft.raw='日常 生活';stash()
 await action('save')
 assert.equal(page,'home')
 await action('date',day());assert.equal(page,'library')
 assert.equal(filtered().length,1)
 assert.match($('#list').innerHTML,/待补德语/)
 navigate('home');draft.de='Danke';draft.lang='de';await action('save')
 navigate('library');await action('filter','pending')
 assert.equal(filtered().length,2)
 assert.match($('#list').innerHTML,/待补中文/)
 await action('topic',topicKeys.indexOf(null))
 assert.equal(filtered()[0].de,'Danke')
 await action('topic',topicKeys.indexOf('生活'))
 assert.equal(filtered().length,1)
 filter='pending';assert.equal(filtered().length,1)
 const n=filtered()[0]
 editor(n);$('#zh').value=n.zh;$('#date').value=n.date;$('#tags').value=n.tags.join(' ')
 changeText(edit,'Guten Morgen');recolor(edit,6,12,2);changeText(edit,'Einen guten Morgen')
 assert.match(paint(edit),/tone2">Morgen/)
 await action('update')
 assert.equal(filtered().length,0)
 await action('filter','all')
 await action('fav',n.id);assert(filtered()[0].fav)
 filter='pending';assert.equal(filtered().length,0)
 navigate('practice');await action('start');assert.equal(deck.length,1)
 await action('rate','done')
 assert(data.notes.find(x=>x.id===n.id).done);assert.equal(data.reviews.length,1)
 await previewDoc(new File(['# Sitzung\nEin Test.'],'Sitzung.md'))
 $('#docdate').value=day();$('#docname').value='Sitzung'
 await action('confirmdoc')
 Object.assign($('#text'),{value:source.text,selectionStart:10,selectionEnd:19})
 await action('extract');assert.equal(edit.de,'Ein Test.')
 $('#zh').value='测试';await action('update')
 assert.equal(data.notes[0].source.title,'Sitzung')
 const archive=backup(data),buf=await archive.arrayBuffer()
 assert.equal(JSON.stringify(unpack(buf)),JSON.stringify({version:1,...data}))
 assert(validBackup(unpack(buf)))
 const original=JSON.stringify(data)
 data={notes:[],docs:[],reviews:[]}
 await previewBackup(archive);await action('merge')
 await previewBackup(archive);await action('merge')
 assert.equal(JSON.stringify(data),original)
 new Uint8Array(buf)[100]^=1
 assert.throws(()=>unpack(buf))
 assert.equal(crc(enc.encode('123456789')),0xcbf43926)
 console.log('PASS: rendering, capture, filtering, color ranges, practice, excerpt, ZIP round trip, duplicates, corruption')
}
