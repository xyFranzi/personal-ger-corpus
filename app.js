const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const day=(d=new Date())=>[d.getFullYear(),... [d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0'))].join('-')
const now=()=>new Date().toISOString(), uid=()=>crypto.randomUUID()
const btn=(a,k,label='',cls='',title=label)=>`<button type="button" data-do="${a}" class="${cls}" title="${esc(title)}" aria-label="${esc(title)}">${icon(k)}${label}</button>`
const tool=(a,k,t,c='')=>btn(a,k,'','tool '+c,t)
const tags=s=>[...new Set(s.split(/[,，#\s]+/).filter(Boolean))]
const chips=n=>n.tags.map((t,i)=>`<button class="chip" data-do="tag:${n.id}:${i}"># ${esc(t)}</button>`).join('')
const empty=t=>'<div class="empty">'+t+'</div>'
let timer
function toast(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2900)}
function show(title,html){
 modal.innerHTML='<div class="row heading"><h2>'+esc(title)+'</h2>'+tool('close','close','关闭')+'</div>'+html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
let data={notes:[],docs:[],reviews:[]},db,rev=0, busy=false
const openDB=indexedDB.open('wortheft',1)
openDB.onupgradeneeded=()=>openDB.result.createObjectStore('library')
openDB.onerror=()=>main.textContent='无法访问本地数据库，请允许网站存储并刷新。'
openDB.onsuccess=()=>{
 db=openDB.result
 const get=db.transaction('library').objectStore('library').get('all')
 get.onsuccess=()=>{if(get.result)({data,rev}=get.result);render()}
 get.onerror=openDB.onerror
}
async function commit(change){
 if(busy)throw Error('正在保存，请稍后重试')
 busy=true
 try{
  const next=structuredClone(data)
  change(next)
  await new Promise((ok,no)=>{
   const tx=db.transaction('library','readwrite'), store=tx.objectStore('library'), get=store.get('all')
   get.onsuccess=()=>{
    if((get.result?.rev||0)!==rev){no(Error('其他窗口已修改数据，请刷新后重试'));tx.abort();return}
    store.put({data:next,rev:rev+1},'all')
   }
   tx.oncomplete=ok
   tx.onabort=()=>no(Error('保存失败，请检查设备剩余空间'))
  })
  rev++;data=next
 }finally{busy=false}
}
const palette=['#d45335','#3476c5','#21815c','#a46c16','#905ac4']
function paint(n,md=false){
 let out='',p=0
 for(const [a,b,c] of n.marks){
  out+=esc(n.de.slice(p,a))+'<span '+(md?'style="color:'+palette[c]+'"':'class="tone'+c+'"')+'>'+esc(n.de.slice(a,b))+'</span>'
  p=b
 }
 return out+esc(n.de.slice(p))
}
function recolor(n,a,b,c){
 const m=[]
 for(const [x,y,z] of n.marks){
  if(x<a)m.push([x,Math.min(y,a),z])
  if(y>b)m.push([Math.max(x,b),y,z])
 }
 if(c>=0)m.push([a,b,c])
 n.marks=m.sort((a,b)=>a[0]-b[0])
}
function changeText(n,s){
 const old=n.de
 let a=0,b=0
 while(a<Math.min(old.length,s.length)&&old[a]===s[a])a++
 while(b<Math.min(old.length,s.length)-a&&old.at(-1-b)===s.at(-1-b))b++
 recolor(n,a,old.length-b,-1)
 n.marks=n.marks.map(([x,y,c])=>x>=old.length-b?[x+s.length-old.length,y+s.length-old.length,c]:[x,y,c])
 n.de=s
}
const base=()=>({id:uid(),zh:'',de:'',note:'',tags:[],marks:[],date:day(),fav:false,done:false,created:now(),updated:now()})
const examples=[
 ['Das klingt nach einem guten Plan.','这听起来是个不错的计划。',['小组会议','表达赞同'],[[4,15,0]]],
 ['Ich schaue mir das nachher genauer an.','我待会儿再仔细看一下。',['工作','日常交流'],[[4,14,2],[27,37,2]]],
 ['','我这边复现不了这个问题。',['编程','问题排查'],[]]
].map(([de,zh,tags,marks],i)=>({...base(),id:'sample'+i,de,zh,tags,marks}))
let page='home',filter='all',query='',tag='',date='',month=new Date(),reviewIndex=0,deck=[],pos=0,scope='',edit,source,imported,restore,prepared
const samples=()=>!data.notes.length&&!localStorage.noSamples
const notes=()=>samples()?examples:data.notes
const find=id=>notes().find(n=>n.id===id)
const allTags=()=>[...new Set(notes().flatMap(n=>n.tags))]
const options=(items,selected)=>items.map(t=>`<option ${t===selected?'selected':''}>${esc(t)}</option>`).join('')
let draft=JSON.parse(localStorage.draft||'null')||{...base(),lang:'zh',raw:''}
const stash=()=>{try{localStorage.draft=JSON.stringify(draft)}catch{toast('草稿空间不足，请及时保存')}}
function theme(dark){
 document.documentElement.classList.toggle('dark',dark)
 $('meta[name=theme-color]').content=dark?'#151e1a':'#f5f8f5'
 $('.tools').innerHTML=tool('theme',dark?'sun':'moon',dark?'日间模式':'夜间模式')+tool('export','share','分享、备份与恢复')
}
theme(localStorage.theme?localStorage.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches)
function render(){
 $('nav').innerHTML=[['home','pen','速记'],['library','book','表达库'],['docs','folder','素材库'],['practice','cards','回忆练习']].map(([id,k,t])=>btn('page:'+id,k,t,id===page?'active':'')).join('')
 if(page==='docs')return documentsPage()
 if(page==='practice')return practice()
 if(page==='home'){
  main.innerHTML=`<section class="home"><h1 class="title">添加新表达</h1>
   <div id="composer" class="box"></div>
   <div class="overview"><div id="daily" class="box"></div><div id="calendar" class="box"></div></div></section>`
  compose();daily();calendar()
  return
 }
 main.innerHTML=`<section class="library"><div class="row title"><h1>表达库</h1><span id="total" class="count"></span>
 <label class="search">${icon('search')}<input type="search" id="query" placeholder="搜索表达、标签…" value="${esc(query)}"></label></div>
 <div class="browse"><section class="box themes"><h2>按主题浏览</h2><div id="topics"></div></section>
 <section><div id="filters" class="row"></div><div id="list"></div></section></div></section>`
 list()
}
function compose(){
 const zh=draft.lang==='zh', second=zh?'de':'zh'
 $('#composer').innerHTML=`<div class="row"><div class="segment">${btn('lang:zh','','中文',zh?'selected':'')}${btn('lang:de','','Deutsch',!zh?'selected':'')}</div>
 <label class="row day">${icon('date')}${draft.date.replaceAll('-','.')}<input type="date" id="quickdate" value="${draft.date}"></label></div>
 <textarea id="quick" rows="2" placeholder="${zh?'今天想用德语说点什么？':'Was möchtest du sagen?'}">${esc(draft[draft.lang])}</textarea>
 ${draft.both||draft[second]?`<textarea id="second" rows="2" placeholder="${zh?'补充德语表达':'补充中文意思'}">${esc(draft[second])}</textarea>`:''}
 ${draft.more||draft.note?'<textarea id="memo" rows="2" placeholder="记录用法、语法或当时的情境…">'+esc(draft.note)+'</textarea>':''}
 ${draft.tagging||draft.raw?'<input id="quicktags" list="taglist" placeholder="场景标签，用空格分隔" value="'+esc(draft.raw)+'"><datalist id="taglist">'+options(allTags())+'</datalist>':''}
 <div class="row foot">${btn('tagging','tag','标签')}${btn('both','swap','双语')}${btn('more','note','笔记')}${btn('save','plus','保存','primary push')}</div>`
}
const missing=n=>!n.de.trim()?'待补德语':!n.zh.trim()?'待补中文':''
let topicKeys=[]
function list(){
 const counts=new Map([['',notes().length]])
 for(const n of notes())for(const t of n.tags.length?n.tags:[null])counts.set(t,(counts.get(t)||0)+1)
 if(!counts.has(tag))tag=''
 topicKeys=[...counts.keys()]
 const topics=$('#topics'),left=topics.scrollLeft
 topics.innerHTML=topicKeys.map((t,i)=>{
  const label=(t??'未分类')||'全部主题'
  return btn('topic:'+i,t?'tag':'',esc(label)+'<span class="push">'+counts.get(t)+'</span>',tag===t?'chosen':'',label)
 }).join('')
 topics.scrollLeft=left
 $('#filters').innerHTML=[['all','全部'],['pending','待补全'],['fav','已收藏'],['done','已掌握']].map(([a,t])=>btn('filter:'+a,'',t,a===filter?'chosen':'')).join('')+tool('filters','filter','筛选主题与日期','push '+(tag!==''||date?'accent':''))
 const found=filtered()
 $('#total').textContent=found.length+' 条'
 $('#list').innerHTML=(tag!==''||date?btn('clear','close',esc([tag??'未分类',date].filter(Boolean).join(' · ')),'chip'):'')+
 (samples()?'<div class="row hint">示例表达 · 保存第一条后自动隐藏'+btn('hide','','隐藏','push')+'</div>':'')+
 (found.map(card).join('')||empty(notes().length?'没有符合条件的表达'+btn('reset','','清除筛选','accent'):'还没有表达'+btn('page:home','pen','去速记','accent')))
}
function filtered(){
 return notes().filter(n=>(!date||date===n.date)&&(tag===null?!n.tags.length:!tag||n.tags.includes(tag))&&(filter==='all'||(filter==='pending'?missing(n):n[filter]))&&matches([n.zh,n.de,n.note,...n.tags].join(' '))).sort((a,b)=>b.date.localeCompare(a.date)||b.created.localeCompare(a.created))
}
function matches(s){return s.toLowerCase().includes(query.trim().toLowerCase())}
function card(n){
 return `<article class="box" data-do="edit:${n.id}"><div class="row top"><div class="copy">
 ${n.de?'<div class="german" lang="de">'+paint(n)+'</div>':''}
 ${n.zh?'<div class="chinese">'+esc(n.zh)+'</div>':''}</div>
 ${tool('fav:'+n.id,'star',n.fav?'取消收藏':'收藏',n.fav?'gold':'')}
 </div>${n.note?'<div class="memo">'+esc(n.note)+'</div>':''}
 <div class="row meta">${missing(n)?'<small>'+missing(n)+'</small>':''}${chips(n)}${n.done?'<small>✓ 已掌握</small>':''}
 <span class="push">${n.date.replaceAll('-','.')}</span>${tool('edit:'+n.id,'pen','编辑表达')}</div></article>`
}
function daily(){
 const pool=notes().filter(n=>n.de&&n.zh)
 let seed=Number(day().replaceAll('-',''))
 for(let i=pool.length-1;i>0;i--){
  seed=seed*16807%2147483647
  const j=seed%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 const n=pool[reviewIndex%pool.length]
 $('#daily').innerHTML=`<div class="row"><h2>每日回顾</h2>${samples()?'<small>示例</small>':''}${pool.length>1?tool('shuffle','shuffle','换一句','push'):''}</div>
 ${n?`<div data-do="edit:${n.id}" class="quote"><div class="german">${esc(n.de)}</div><div class="chinese">${esc(n.zh)}</div></div>`:'<p>补齐双语后，每天回顾一句。</p>'}`
}
function calendar(){
 let y=month.getFullYear(),m=month.getMonth(),counts={}
 for(const d of [...data.notes.map(n=>n.date),...data.reviews.map(r=>r.date)])counts[d]=(counts[d]||0)+1
 const levels=[0,1,2,4,7]
 let cells='<i></i>'.repeat((new Date(y,m,1).getDay()+6)%7)
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
  let d=day(new Date(y,m,i)),c=counts[d]||0
  cells+=btn('date:'+d,'',i,'level'+levels.filter(x=>x<=c).length+(d===day()?' today':''),d+' · '+c+' 次')
 }
 $('#calendar').innerHTML=`<div class="row"><h2>学习日历</h2><div class="push row">${tool('month:-1','left','上个月')}${y}年${m+1}月${tool('month:1','right','下个月')}</div></div>
 <div class="grid">${[...'一二三四五六日'].map(x=>'<span>'+x+'</span>').join('')}${cells}</div>
 <div class="row legend">记录与练习<span class="push">少</span>${levels.map((_,i)=>'<i class="level'+(i+1)+'"></i>').join('')}多</div>`
}
function editor(n){
 edit=structuredClone(n)
 const existing=data.notes.some(x=>x.id===n.id)
 show(existing?'编辑表达':'保存为新表达',`
 <label>中文<textarea id="zh" rows="2">${esc(n.zh)}</textarea></label>
 <label>德语 · 选中文字后点颜色<textarea id="de" lang="de" rows="3">${esc(n.de)}</textarea></label>
 <div class="row colors">${palette.map((color,i)=>btn('color:'+i,'','<i style="background:'+color+'"></i>','',['红色','蓝色','绿色','橙色','紫色'][i])).join('')}${btn('color:-1','','清除颜色')}</div>
 <div id="preview" class="german">${paint(n)}</div>
 <label>笔记<textarea rows="2" id="note">${esc(n.note)}</textarea></label>
 <label>场景标签 · 空格分隔<input id="tags" value="${esc(n.tags.join(' '))}"></label>
 <label>记录日期<input id="date" type="date" value="${n.date}"></label>
 ${n.source?btn('origin','folder',esc(n.source.title),'origin'):''}
 <div class="row state">${btn('favorite','star','收藏',n.fav?'gold':'')}${btn('master','check','已掌握',n.done?'accent':'')}</div>
 <div class="row">${existing?btn('delete','','删除','danger'):''}${btn('single','share','分享')}${btn('update','','保存','primary push')}</div>`)
}
function readEdit(){
 edit.zh=$('#zh').value;edit.note=$('#note').value;edit.tags=tags($('#tags').value);edit.date=$('#date').value
 if(!edit.date||(!edit.zh.trim()&&!edit.de.trim()))throw Error('请填写日期和至少一项表达')
 if(!edit.de.trim()){edit.de='';edit.marks=[]}
 if(!edit.zh.trim())edit.zh=''
 edit.updated=now()
 return edit
}
function practice(){
 if(!deck.length){
 main.innerHTML=`<section class="center"><h1>回忆练习</h1><div class="box study"><h2>看中文，说德语</h2>
 <p>先尝试自己说一遍，再对照原句。</p>
 <select id="scope"><option value="">全部场景</option>${options(allTags(),scope)}</select>
 <label><input id="skip" type="checkbox" checked> 跳过已掌握</label>
 <label><input id="only" type="checkbox"> 只练收藏</label>
 <p>${samples()?'当前使用示例，不计入学习记录。':'只有同时填写中文和德语的表达会参与练习。'}</p>
 ${btn('start','','开始练习','primary')}</div></section>`
 return
 }
 const n=deck[pos]
 main.innerHTML=`<section class="center"><div class="row title"><h1>回忆练习</h1>${btn('end','','结束','push')}</div><div class="box study">
 ${!n?'<h2>练习完成</h2><p>本轮练习了 '+deck.length+' 条表达</p>'+btn('end','','再来一轮','primary'):`<small>${pos+1} / ${deck.length}</small><h2 class="copy">${esc(n.zh)}</h2>
 ${btn('reveal','','显示德语','primary')}<div id="answer" hidden><div class="german">${paint(n)}</div><p>${esc(n.note)}</p>
 <div class="row">${btn('rate:again','','还需练习')}${btn('rate:ok','','说出来了')}${btn('rate:done','check','已掌握','primary')}</div></div>`}</div></section>`
}
function documentsPage(){
 main.innerHTML=`<section class="center"><div class="row title"><h1>素材库</h1>${btn('import','plus','导入 Markdown','primary push')}</div>
 <input id="docquery" type="search" placeholder="搜索标题或会议原文"><div id="docs"></div></section>`
 docList('')
}
function docList(q){
 $('#docs').innerHTML=data.docs.filter(d=>(d.title+d.text+d.tags.join(' ')).toLowerCase().includes(q.toLowerCase())).map(d=>`<article class="box" data-do="doc:${d.id}"><h2>${esc(d.title)}</h2><p>${esc(d.text.slice(0,120))}</p><small>${d.date} · ${esc(d.tags.join(' / '))}</small> ${btn('doc:'+d.id,'','阅读与摘录')}</article>`).join('')||empty(q?'没有找到素材':'导入 .md 会议稿，选取原文中的句子保存为表达。')
}
function openDoc(d,ref){
 source=d
 show(d.title,`<small>${d.date} · ${esc(d.tags.join(' / '))}</small><p>在原文中选取德语，点击下方按钮摘录。</p>
 <textarea readonly id="text">${esc(d.text)}</textarea><div class="row">${btn('remove','','删除素材','danger')}${btn('extract','plus','摘成表达','primary push')}</div>`)
 if(ref){
  const el=$('#text');el.focus()
  el.setSelectionRange(ref.offset,ref.offset+ref.quote.length)
  el.scrollTop=el.scrollHeight*ref.offset/el.value.length
 }
}
function exportPage(){
 show('分享与备份',`<p>本机有 ${data.notes.length} 条表达、${data.docs.length} 篇素材。请定期将备份存到「文件」或发送给自己。</p>
 <div class="stack">${btn('full','share','完整备份 · ZIP','primary')}${btn('batch','book','导出当前筛选的表达 · ZIP')}${btn('restore','folder','恢复 Wortheft 备份')}${btn('import','plus','导入 Markdown 素材')}</div>
 <p>完整备份包含会议原文和练习记录。仅导出表达也可能包含摘录，请确认接收人。</p>
 <p>iPhone 安装 · 在 Safari 中打开网址，轻点共享，选择「添加到主屏幕」。数据只保存在当前安装中。</p>`)
}
function filePage(blob,name){
 prepared=new File([blob],name,{type:blob.type})
 const share=!!navigator.canShare?.({files:[prepared]})
 const html=`<p>${esc(name)} · ${Math.ceil(blob.size/1024)} KB</p><p>${share?'在系统分享菜单中选择 Telegram 或「存储到文件」。':'当前设备无法直接分享此文件。下载后，可在 Telegram 中选择附件发送。'}</p>
 <div class="row">${btn('download','','下载文件',share?'':'primary')}${share?btn('send','share','系统分享','primary push'):''}</div>`
 if($('#de')){
  $('#sharing')?.remove()
  modal.insertAdjacentHTML('beforeend','<div id="sharing">'+html+'</div>');modal.scrollTop=modal.scrollHeight
 }else show('导出文件',html)
}
function pick(accept,fn){
 const input=document.createElement('input');input.type='file';input.accept=accept
 input.onchange=async()=>{if(input.files[0])try{await fn(input.files[0])}catch(e){alert('无法读取文件，请检查格式与完整性。')}}
 input.click()
}
async function previewDoc(file){
 const text=await file.text()
 if(!text.trim())throw Error()
 if(data.docs.some(d=>d.text===text)){alert('这篇素材已导入');return}
 imported={id:uid(),text,created:now()}
 show('导入 Markdown',`<label>标题<input id="docname" value="${esc(file.name.replace(/\.md$/i,''))}"></label>
 <label>日期<input type="date" id="docdate" value="${day()}"></label>
 <label>默认标签<input id="doctags" placeholder="用空格分隔"></label><pre>${esc(text.slice(0,600))}</pre>${btn('confirmdoc','','导入','primary')}`)
}
function validBackup(o){
 const str=s=>typeof s==='string', id=s=>str(s)&&/^[a-f0-9-]{36}$/.test(s),date=s=>str(s)&&/^\d{4}-\d\d-\d\d$/.test(s)
 const base=x=>id(x.id)&&date(x.date)&&str(x.created)&&Array.isArray(x.tags)&&x.tags.every(str)
 const unique=a=>new Set(a.map(x=>x.id)).size===a.length
 return o.version===1&&o.notes.every(n=>base(n)&&[n.zh,n.de,n.note,n.updated].every(str)&&typeof n.done==='boolean'&&typeof n.fav==='boolean'&&n.marks.every(([a,b,c])=>[a,b,c].every(Number.isInteger)&&a>=0&&b>a&&b<=n.de.length&&!!palette[c])&&(!n.source||id(n.source.id)&&str(n.source.title)&&str(n.source.quote)&&Number.isInteger(n.source.offset)))&&o.docs.every(d=>base(d)&&str(d.title)&&str(d.text))&&o.reviews.every(r=>id(r.id)&&id(r.note)&&date(r.date)&&str(r.result))&&[o.notes,o.docs,o.reviews].every(unique)
}
async function previewBackup(file){
 const o=unpack(await file.arrayBuffer())
 if(!validBackup(o))throw Error()
 restore=structuredClone(data)
 let added=0,same=0,conflict=0
 const replacements=[]
 for(const k of ['notes','docs','reviews']){
  const map=new Map(data[k].map((x,i)=>[x.id,i]))
  for(const x of o[k]){
   const i=map.get(x.id)
   if(i===undefined){restore[k].push(x);added++}
   else if(JSON.stringify(data[k][i])===JSON.stringify(x))same++
   else {conflict++;replacements.push([k,i,x])}
  }
 }
 show('恢复预览',`<p>备份中有 ${o.notes.length} 条表达、${o.docs.length} 篇素材、${o.reviews.length} 次练习。</p><p>新增 ${added} 项 · 重复 ${same} 项 · 冲突 ${conflict} 项</p>
 ${conflict?'<label><input type="checkbox" id="overwrite"> 用备份覆盖冲突项（默认保留本机版本）</label>':''}
 ${btn('merge','','确认合并','primary')}`)
 if(conflict)$('#overwrite').onchange=e=>{for(const [k,i,x] of replacements)restore[k][i]=e.target.checked?x:data[k][i]}
}
document.oninput=e=>{
 const {id,value}=e.target
 const field={quick:draft.lang,second:draft.lang==='zh'?'de':'zh',memo:'note',quicktags:'raw',quickdate:'date'}[id]
 if(field){draft[field]=value;stash();if(id==='quickdate'&&value)compose()}
 if(id==='query'){query=value;list()}
 if(id==='de'){changeText(edit,value);$('#preview').innerHTML=paint(edit)}
 if(id==='docquery')docList(value)
 if(modal.open)$('#sharing')?.remove()
}
function resetFilters(){query=tag=date='';filter='all'}
function navigate(p){page=p;deck=[];render();scrollTo(0,0)}
document.addEventListener('pointerdown',e=>{if(e.target.closest('.colors button'))e.preventDefault()})
document.onclick=async e=>{
 const el=e.target.closest('[data-do]')
 if(!el)return
 const [a,v,i]=el.dataset.do.split(':')
 try{await action(a,v,i,el)}catch(err){if(err.name!=='AbortError')modal.open?alert(err.message):toast(err.message)}
}
async function action(a,v,i,el){
 switch(a){
 case 'close':modal.close();break
 case 'page':navigate(v);break
 case 'theme':localStorage.theme=document.documentElement.classList.contains('dark')?'light':'dark';theme(localStorage.theme==='dark');break
 case 'lang':draft.lang=v;stash();compose();$('#quick').focus();break
 case 'more':case 'both':case 'tagging':
 draft[a]=!draft[a];stash();compose();$({more:'#memo',both:'#second',tagging:'#quicktags'}[a])?.focus();break
 case 'save':{
 const {zh,de,date:dt,raw,note}=draft
 if(!zh.trim()&&!de.trim()){toast('先写下一句话');$('#quick').focus();return}
 if(!dt)throw Error('请选择记录日期')
 const n={...base(),zh:zh.trim(),de:de.trim(),tags:tags(raw),date:dt,note}
 await commit(d=>d.notes.unshift(n))
 draft={...base(),lang:draft.lang,raw:''};localStorage.removeItem('draft');resetFilters();render();toast('已保存');break}
 case 'hide':localStorage.noSamples='1';render();break
 case 'topic':tag=topicKeys[Number(v)];list();break
 case 'filter':filter=v;list();break
 case 'clear':tag=date='';list();break
 case 'tag':tag=find(v).tags[i];list();break
 case 'filters':show('筛选表达',`<label>主题<select id="scene"><option value="">全部主题</option><option value="#" ${tag===null?'selected':''}>未分类</option>${options(allTags(),tag)}</select></label><label>记录日期<input type="date" id="day" value="${date}"></label><div class="row">${btn('reset','','重置')}${btn('apply','','应用','primary push')}</div>`);break
 case 'reset':resetFilters();modal.close();render();break
 case 'apply':tag=$('#scene').value==='#'?null:$('#scene').value;date=$('#day').value;modal.close();list();break
 case 'month':month=new Date(month.getFullYear(),month.getMonth()+Number(v),1);calendar();break
 case 'date':resetFilters();date=v;navigate('library');toast(v+' · 练习 '+data.reviews.filter(r=>r.date===v).length+' 次');break
 case 'shuffle':reviewIndex++;daily();break
 case 'edit':editor(find(v));break
 case 'fav':
 if(samples()){editor({...find(v),fav:true});return}
 await commit(d=>{const n=d.notes.find(x=>x.id===v);n.fav=!n.fav;n.updated=now()});list();break
 case 'favorite':edit.fav=!edit.fav;el.classList.toggle('gold',edit.fav);$('#sharing')?.remove();break
 case 'master':edit.done=!edit.done;el.classList.toggle('accent',edit.done);$('#sharing')?.remove();break
 case 'color':{
 const de=$('#de'),x=de.selectionStart,y=de.selectionEnd
 if(x===y){alert('请先选中德语框中的文字');return}
 recolor(edit,x,y,Number(v));$('#preview').innerHTML=paint(edit);$('#sharing')?.remove();break}
 case 'update':{
 const n=readEdit()
 if(n.id.startsWith('sample'))n.id=uid()
 await commit(d=>{d.notes=[n,...d.notes.filter(x=>x.id!==n.id)]})
 modal.close()
 if(page==='docs'){resetFilters();navigate('library')}
 else if(page==='library')list()
 else render()
 toast('已保存');break}
 case 'delete':
 if(confirm('删除这条表达？')){await commit(d=>d.notes=d.notes.filter(n=>n.id!==edit.id));modal.close();render()}break
 case 'start':
 scope=$('#scope').value
 deck=notes().filter(n=>n.zh&&n.de&&(!scope||n.tags.includes(scope))&&(!$('#skip').checked||!n.done)&&(!$('#only').checked||n.fav))
 if(!deck.length){toast('没有符合条件的双语表达');return}
 for(let k=deck.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[deck[k],deck[j]]=[deck[j],deck[k]]}
 pos=0;practice();break
 case 'end':deck=[];practice();break
 case 'reveal':el.remove();$('#answer').hidden=false;break
 case 'rate':
 if(!samples())await commit(d=>{
 const n=d.notes.find(x=>x.id===deck[pos].id)
 if(v!=='ok'){n.done=v==='done';n.updated=now()}
 d.reviews.push({id:uid(),note:n.id,date:day(),result:v})
 })
 pos++;practice();break
 case 'import':pick('.md,.markdown,.txt,text/markdown,text/plain',previewDoc);break
 case 'confirmdoc':
 if(!$('#docdate').value||!$('#docname').value.trim())throw Error('请填写标题和日期')
 Object.assign(imported,{title:$('#docname').value,date:$('#docdate').value,tags:tags($('#doctags').value)})
 await commit(d=>d.docs.unshift(imported));navigate('docs');openDoc(imported);break
 case 'doc':openDoc(data.docs.find(d=>d.id===v));break
 case 'extract':{
 const t=$('#text'),quote=t.value.slice(t.selectionStart,t.selectionEnd)
 if(!quote.trim())throw Error('请先在原文中选取文字')
 editor({...base(),de:quote,tags:source.tags,source:{title:source.title,id:source.id,offset:t.selectionStart,quote}});break}
 case 'origin':{
 const d=data.docs.find(d=>d.id===edit.source.id)
 if(!d)alert(edit.source.quote)
 else if(confirm('离开编辑并查看原文？未保存的改动将丢失。'))openDoc(d,edit.source)
 break}
 case 'remove':
 if(confirm('删除原文？已摘录的句子会保留。')){await commit(d=>d.docs=d.docs.filter(x=>x.id!==source.id));modal.close();render()}break
 case 'export':exportPage();break
 case 'full':filePage(backup(data),'Wortheft-'+day()+'.zip');break
 case 'batch':{
 const subset=samples()?[]:filtered()
 if(!subset.length)throw Error('没有可导出的表达')
 filePage(backup({notes:subset,docs:[],reviews:[]}),'Expressions-'+day()+'.zip');break}
 case 'single':filePage(new Blob([markdown(readEdit())],{type:'text/plain'}),'Wortheft-'+edit.date+'.md');break
 case 'download':{
 const link=document.createElement('a');link.href=URL.createObjectURL(prepared);link.download=prepared.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);break}
 case 'send':await navigator.share({files:[prepared]});break
 case 'restore':pick('.zip,application/zip',previewBackup);break
 case 'merge':await commit(d=>Object.assign(d,restore));modal.close();resetFilters();navigate('home');toast('已合并备份');break
 }
}
let today=day()
document.addEventListener('visibilitychange',()=>{
 if(document.hidden||today===day())return
 if(!draft.zh&&!draft.de&&!draft.note&&draft.date===today)draft.date=day()
 today=day();reviewIndex=0;month=new Date()
 if(page==='home'&&!modal.open)render()
})
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('离线资源未安装，请联网刷新'))
