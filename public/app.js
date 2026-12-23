import {escape as esc,markdown,tags,score,attachments,parseFile,serialize,combined,validId} from './lib/notes.js'
import {notes,account,get,put,change,make,day,uuid,connect,setAccount,exchange} from './store.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const dialog=document.querySelector('dialog')
const pane=name=>document.body.dataset.pane=name
const live=()=>[...notes.values()].filter(n=>!n.deleted)
const status=n=>n.conflict?'Conflict':!account?'Local':n.pending?'Pending':'Synced'
const format=(d,options)=>new Date(d).toLocaleDateString('en-US',options)
const full={month:'long',day:'numeric',year:'numeric'}
const folders=[['All notes','notes'],['Diary','diary'],['Pinned','pin']]
let filter='All notes',selected,editing=false,reverse=false,timer,busy=false,retry,displayed
const current=()=>notes.get(selected)
const urls=[]
function results(){
  const q=$('query').value
  return live().filter(n=>score(n,q)&&(filter==='All notes'||(filter==='Pinned'&&n.pinned)||
    (filter==='Diary'&&n.kind==='diary')||(filter.startsWith('#')&&tags(n.body).includes(filter.slice(1)))))
    .sort((a,b)=>(filter==='Diary'?(b.entryDate.localeCompare(a.entryDate)*(reverse?-1:1)):0)||
      score(b,q)-score(a,q)||(b.updatedAt-a.updatedAt)*(reverse?-1:1))
}
function list(){
  const all=live(),counts=new Map()
  for(const n of all) for(const tag of tags(n.body)) counts.set(tag,(counts.get(tag)||0)+1)
  function link(name,label,img,count){
    return '<button data-filter="'+esc(name)+'" class="'+(name===filter?'selected':'')+'">'+icon(img)+'<span>'+esc(label)+'</span><small>'+count+'</small></button>'
  }
  $('folders').innerHTML=folders.map(([name,img],i)=>link(name,name,img,i===0?all.length:all.filter(n=>i===1?n.kind==='diary':n.pinned).length)).join('')
  $('tags').innerHTML=[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([tag,count])=>link('#'+tag,tag,'tag',count)).join('')||'<p>Type #tag in a note.</p>'
  $('heading').textContent=filter
  $('today').hidden=filter!=='Diary'
  const rows=results()
  let group='',html=''
  for(const n of rows){
    if(filter==='Diary'&&group!==n.entryDate){
      html+=(group?'</div>':'')+'<div class="day"><h3>'+format(n.entryDate+'T12:00',full)+'</h3>'
      group=n.entryDate
    }
    const excerpt=n.body.replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/[#*_`>]/g,'').trim()
    html+='<button class="row '+(selected===n.id?'selected':'')+'" data-id="'+n.id+'"><strong>'+esc(n.title||'Untitled')+'</strong><span>'+esc(excerpt.slice(0,130)||'Blank note')+'</span><div>'+
      (n.pinned?icon('pin'):'')+(n.kind==='diary'?icon('diary'):'')+'<time>'+format(n.entryDate?n.entryDate+'T12:00':n.updatedAt,{month:'short',day:'numeric'})+'</time><small>'+status(n)+'</small></div></button>'
  }
  $('list').innerHTML=html?(html+(group?'</div>':'')):'<p>'+(all.length?'No matching notes.':'No notes yet. Write the first one.')+'</p>'
}
function metadata(n){
  $('state').innerHTML=icon(account?'cloud':'local')+(timer?'Saving…':account||n.conflict?status(n):'Local only')
  $('meta').innerHTML=icon('calendar')+'<time>'+format(n.entryDate?n.entryDate+'T12:00':n.updatedAt,full)+'</time>'+
    tags(n.body).map(t=>'<button data-filter="#'+t+'">#'+t+'</button>').join('')
  $('stats').innerHTML='<span>'+n.body.trim().split(/\s+/).filter(Boolean).length+' words</span><time>Edited '+format(n.updatedAt,{month:'short',day:'numeric'})+', '+new Date(n.updatedAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+'</time>'
  $('pin').classList.toggle('selected',!!n.pinned)
  $('pin').title=n.pinned?'Unpin note':'Pin note'
  $('pin').setAttribute('aria-label',$('pin').title)
  $('convert').textContent=n.kind==='diary'?'Move out of diary':'Add to diary'
  $('resolve').hidden=!n.conflict
}
function show(id,edit=false){
  flush()
  selected=id
  editing=edit
  const n=current()
  displayed=n
  list()
  urls.splice(0).forEach(u=>URL.revokeObjectURL(u))
  for(const key of ['paper','actions','stats','state']) $(key).hidden=!n
  if(!n){$('menu').hidden=true;return}
  metadata(n)
  $('titleText').textContent=n.title||'Untitled'
  $('title').value=n.title
  $('body').value=n.body
  $('date').value=n.entryDate||day()
  $('date').hidden=!edit||n.kind!=='diary'
  $('titleLabel').hidden=$('bodyLabel').hidden=$('title').hidden=$('body').hidden=!edit
  $('titleText').hidden=$('render').hidden=edit
  $('edit').classList.toggle('selected',edit)
  $('preview').classList.toggle('selected',!edit)
  $('paper').scrollTop=0
  $('render').innerHTML=edit?'':markdown(n.body)
  for(const img of $('render').querySelectorAll('img[data-id]')){
    get('images',img.dataset.id).then(blob=>{
      if(blob&&img.isConnected){img.src=URL.createObjectURL(blob);urls.push(img.src)}
    })
  }
  if(edit) (n.title?$('body'):$('title')).focus()
}
function report(err){
  $('message').textContent=err.message
  if(!dialog.open) alert(err.message)
}
function update(fields){
  const n={...current(),...fields,sample:false}
  change(n).catch(report)
  displayed=current()
  list()
  metadata(displayed)
  schedule()
}
function flush(){
  if(!timer)return
  clearTimeout(timer)
  timer=null
  update({title:$('title').value,body:$('body').value,entryDate:current().kind==='diary'?$('date').value||day():null})
}
for(const key of ['title','body','date']) $(key).oninput=()=>{
  clearTimeout(timer)
  timer=setTimeout(flush,350)
  $('state').textContent='Saving…'
}
window.addEventListener('pagehide',flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
function choose(){
  flush()
  show(results()[0]?.id)
  $('list').scrollTop=0
}
function create(kind){
  flush()
  filter=kind==='diary'?'Diary':'All notes'
  $('query').value=''
  $('query').parentElement.classList.remove('filled')
  const n=make(kind)
  change(n).catch(report)
  pane('editor')
  show(n.id,true)
  $('list').scrollTop=0
  schedule()
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button')
  if(b!==$('more')) $('menu').hidden=true
  if(!b)return
  if(b.dataset.pane){flush();pane(b.dataset.pane)}
  if(b.dataset.filter){
    filter=b.dataset.filter
    $('query').value=''
    $('query').parentElement.classList.remove('filled')
    pane('list')
    choose()
  }
  if(b.dataset.id){pane('editor');show(b.dataset.id)}
})
$('query').oninput=()=>{
  $('query').parentElement.classList.toggle('filled',!!$('query').value)
  choose()
}
$('sort').onclick=()=>{
  reverse=!reverse
  $('sort').title=reverse?'Oldest first · switch to newest':'Newest first · switch to oldest'
  $('sort').style.transform=reverse?'scaleY(-1)':''
  list()
}
$('new').onclick=$('add').onclick=()=>create('note')
$('today').onclick=()=>create('diary')
$('edit').onclick=()=>show(selected,true)
$('preview').onclick=()=>show(selected)
$('render').ondblclick=()=>show(selected,true)
$('pin').onclick=()=>{flush();update({pinned:!current().pinned})}
$('more').onclick=()=>{$('menu').hidden=!$('menu').hidden}
$('resolve').onclick=()=>{flush();update({conflict:false})}
$('convert').onclick=()=>{
  flush()
  const diary=current().kind!=='diary'
  filter=diary?'Diary':'All notes'
  update({kind:diary?'diary':'note',entryDate:diary?day():null})
  show(selected,true)
}
$('remove').onclick=()=>{
  if(!confirm('Delete this note on all connected devices?'))return
  flush()
  update({deleted:true,body:'',title:''})
  choose()
  pane('list')
}
$('attach').onclick=()=>$('image').click()
$('image').onchange=async()=>{
  const file=$('image').files[0],id=uuid(),note=selected
  $('image').value=''
  if(!file)return
  if(!file.type.startsWith('image/')||file.size>10485760)return report(Error('Choose an image up to 10 MiB'))
  try{
    await put('images',id,file)
    if(note!==selected)return
    if(!editing)show(selected,true)
    const field=$('body')
    field.setRangeText('\n\n![Image](attachment:'+id+')\n\n',field.selectionStart,field.selectionEnd,'end')
    field.oninput()
    flush()
    field.focus()
  }catch(e){report(e)}
}
function download(name,data){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
$('single').onclick=()=>{flush();download((current().title||'Note')+'.md',combined([current()]))}
$('md').onclick=()=>download('Floe.md',combined(live()))
$('json').onclick=async()=>{
  const images={},all=live()
  try{
    for(const id of new Set(all.flatMap(n=>attachments(n.body)))){
      const blob=await get('images',id)
      if(!blob) throw Error('Cannot export a missing image')
      images[id]=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=()=>reject(reader.error)
        reader.readAsDataURL(blob)
      })
    }
    download('Floe.json',serialize(all,images))
  }catch(e){report(e)}
}
$('import').onclick=()=>$('files').click()
$('files').onchange=async()=>{
  try{
    for(const file of $('files').files){
      const data=parseFile(file.name,await file.text())
      const ids=new Map()
      for(const [key,value] of Object.entries(data.images)){
        if(!validId(key)||!/^data:image\/[\w.+-]+;base64,/.test(value))throw Error('Invalid image')
        const [info,content]=value.split(',')
        const blob=new Blob([Uint8Array.from(atob(content),c=>c.charCodeAt(0))],{type:info.slice(5,-7)})
        if(blob.size>10485760)throw Error('Image exceeds 10 MiB')
        ids.set(key,uuid())
        await put('images',ids.get(key),blob)
      }
      for(const n of data.notes){
        n.body=n.body.replace(/\(attachment:([\w-]+)\)/g,(s,k)=>ids.has(k)?'(attachment:'+ids.get(k)+')':s)
        await change({...n,id:uuid()})
      }
    }
    $('folders').firstChild.click()
    dialog.close()
    schedule()
  }catch(e){report(e)}
  $('files').value=''
}
$('examples').onclick=async()=>{
  if(!confirm('Delete all unedited sample notes?'))return
  for(const n of live())if(n.sample)await change({...n,deleted:true,title:'',body:''})
  choose()
  pane('list')
  dialog.close()
  schedule()
}
function settings(){
  $('account').hidden=!!account
  $('connected').hidden=!account
  $('who').textContent=account?account.username+' on '+account.url:''
  $('url').value=account?.url||location.origin
  $('examples').hidden=!live().some(n=>n.sample)
}
$('settings').onclick=$('connection').onclick=()=>{flush();settings();dialog.showModal()}
$('account').onsubmit=async event=>{
  event.preventDefault()
  try{
    await connect($('url').value,$('user').value,$('password').value,event.submitter.value)
    $('password').value=''
    settings()
    sync()
  }catch(e){report(e)}
}
$('disconnect').onclick=async()=>{
  await setAccount(null)
  $('network').textContent='Local only'
  $('message').textContent='Local notes kept. Connecting another account will upload them.'
  settings()
  show(selected,editing)
}
function schedule(){
  clearTimeout(retry)
  if(account)retry=setTimeout(sync,1200)
}
function refresh(){
  if(timer)return
  if(current()?.deleted){choose();pane('list')}
  else if(!current())choose()
  else if(displayed?.updatedAt!==current().updatedAt||displayed?.deviceId!==current().deviceId)show(selected,editing)
  else{displayed=current();list();metadata(displayed)}
}
async function sync(){
  if(!account||busy||timer)return
  busy=true
  $('network').textContent='Syncing…'
  try{
    await exchange(refresh)
    if(account){
      $('network').textContent=$('message').textContent=live().some(n=>n.pending)?'Changes pending':'Synced'
      if([...notes.values()].some(n=>n.pending))schedule()
    }
  }catch(e){
    if(account){
      $('network').textContent='Sync paused'
      $('message').textContent=e.message+'. Changes stay on this device. Retrying automatically.'
    }
  }finally{busy=false}
}
$('sync').onclick=sync
window.addEventListener('online',sync)
setInterval(sync,30000)
choose()
sync()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')
