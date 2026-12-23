// Store UTF-8 files without compression. Restore only archives made by Wortheft.
const enc = new TextEncoder(), dec = new TextDecoder()
function crc(bytes){
 let c=-1
 for(const x of bytes){
  c^=x
  for(let j=0;j<8;j++) c=(c>>>1)^((c&1)?0xedb88320:0)
 }
 return ~c>>>0
}
function zip(entries){
 const files=[], index=[]
 let offset=0,size=0
 if(entries.length>=65535)throw Error('文件数量超限')
 for(const [path,text] of entries){
  const name=enc.encode(path), bytes=enc.encode(text)
  const local=new Uint8Array(30), central=new Uint8Array(46)
  const a=new DataView(local.buffer), b=new DataView(central.buffer)
  a.setUint32(0,0x04034b50,true)
  a.setUint16(4,20,true);a.setUint16(6,2048,true);a.setUint16(12,33,true)
  a.setUint32(14,crc(bytes),true)
  for(const p of [18,22])a.setUint32(p,bytes.length,true)
  a.setUint16(26,name.length,true)
  b.setUint32(0,0x02014b50,true);b.setUint16(4,20,true)
  central.set(local.slice(4),6);b.setUint32(42,offset,true)
  files.push(local,name,bytes);index.push(central,name)
  offset+=30+name.length+bytes.length;size+=46+name.length
 }
 const end=new Uint8Array(22), v=new DataView(end.buffer)
 v.setUint32(0,0x06054b50,true)
 for(const p of [8,10])v.setUint16(p,entries.length,true)
 v.setUint32(12,size,true);v.setUint32(16,offset,true)
 return new Blob([...files,...index,end],{type:'application/zip'})
}
function unpack(buf){
 const v=new DataView(buf), end=buf.byteLength-22
 if(v.getUint32(end,true)!==0x06054b50)throw Error()
 let i=0
 while(i<end&&v.getUint32(i,true)===0x04034b50){
  if(v.getUint16(i+8,true))throw Error()
  const n=v.getUint16(i+26,true), len=v.getUint32(i+18,true)
  const path=dec.decode(new Uint8Array(buf,i+30,n))
  const start=i+30+n+v.getUint16(i+28,true)
  const data=new Uint8Array(buf,start,len)
  if(crc(data)!==v.getUint32(i+14,true))throw Error()
  if(path==='metadata.json')return JSON.parse(dec.decode(data))
  i=start+len
 }
 throw Error()
}
function markdown(n){
 return ['---','id: '+n.id,'date: '+n.date,'created: '+n.created,'updated: '+n.updated,'tags: '+JSON.stringify(n.tags),'favorite: '+n.fav,'mastered: '+n.done,'---','','## Deutsch','',paint(n,true),'','## 中文','',n.zh,'','## 笔记','',n.note,n.source?'\n## 来源\n\n'+n.source.title+'\n\n'+n.source.quote:''].join('\n')
}
function backup(data){
 return zip([...data.notes.map(n=>['expressions/'+n.date+'-'+n.id+'.md',markdown(n)]),
 ...data.docs.map(d=>['materials/'+d.id+'.md',d.text]),['metadata.json',JSON.stringify({version:1,...data})]])
}
