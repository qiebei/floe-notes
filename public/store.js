import {attachments,validate} from './lib/notes.js'
import {lake} from './art.js'

const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open('floe',1)
  r.onupgradeneeded=()=>['notes','images','prefs'].forEach(name=>r.result.createObjectStore(name))
  r.onsuccess=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
})
function transaction(store,method,...args){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,method==='put'?'readwrite':'readonly')
    const request=tx.objectStore(store)[method](...args)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(tx.error)
  })
}
export const get=(store,key)=>transaction(store,'get',key)
export const put=(store,key,value)=>transaction(store,'put',value,key)
export const uuid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
export const day=(d=new Date())=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
const deviceId=await get('prefs','device')||uuid()
await put('prefs','device',deviceId)
export const notes=new Map((await transaction('notes','getAll')).map(n=>[n.id,n]))
export let account=await get('prefs','account')
export function save(n){
  notes.set(n.id,n)
  return put('notes',n.id,n)
}
export function change(n){
  return save({...n,deviceId,updatedAt:Math.max(Date.now(),(notes.get(n.id)?.updatedAt||0)+1),pending:true})
}
export function make(kind='note'){
  return {id:uuid(),title:'',body:'',kind,entryDate:kind==='diary'?day():null}
}
if(!await get('prefs','started')){
  const id=uuid()
  await put('images',id,lake())
  const samples=[
    ['A morning at the lake','![Lake and mountains](attachment:'+id+')\n\nI got to the lake just before seven. The mist was still hanging in the folds of the mountains, and the only sound was the dip of a paddle somewhere across the water.\n\n## Things I noticed\n\n- The line of pines reflected almost perfectly in the water\n- A pair of swallows skimming the surface\n- How slowly the light reached the far shore\n\n> Stay a little longer than you planned.\n\n#nature #journal',true],
    ['Books to come back to','A small shelf of books worth reading twice.\n\n- Pilgrim at Tinker Creek\n- The Living Mountain\n- A Field Guide to Getting Lost\n\n#reading'],
    ['A slower Sunday','Coffee on the balcony, then a long walk through the old neighborhood.\n\n#journal',true],
    ['Notes on attention','What we pay attention to shapes the day. I want to try leaving my phone in the kitchen until after breakfast.\n\n#ideas #reading'],
    ['Packing for the coast','Layers, walking shoes, a small notebook.\n\n- Rain jacket\n- Map and compass\n- Binoculars\n\n#travel #nature'],
    ['The garden in winter','The rosemary is still green. Everything else has settled in for the cold.\n\n#journal #nature',true],
    ['A pocket field guide','Sketch one leaf from every trail this year. Record the place and the season beside each drawing.\n\n#ideas #nature']
  ]
  for(const [i,[title,body,diary]] of samples.entries()){
    const d=new Date(Date.now()-i*86400000)
    await save({...make(diary?'diary':'note'),title,body,entryDate:diary?day(d):null,pinned:i===0||i===1,deviceId,updatedAt:+d,pending:true,sample:true})
  }
  await put('prefs','started',true)
}
async function api(a,path,method='GET',body){
  const headers={}
  if(a.token) headers.Authorization='Bearer '+a.token
  if(body && !(body instanceof Blob)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
  const response=await fetch(a.url+'/api/'+path,{method,headers,body,signal:AbortSignal.timeout(30000)})
  if(!response.ok) throw Error((await response.json().catch(()=>null))?.error||'Server returned '+response.status)
  return response
}
export async function connect(url,username,password,action){
  const target=new URL(url)
  if(!['http:','https:'].includes(target.protocol)) throw Error('Use an HTTP or HTTPS server')
  url=target.href.replace(/\/$/,'')
  const {token}=await (await api({url},'auth/'+action,'POST',{username,password})).json()
  if(!token) throw Error('Missing session token')
  await setAccount({url,username,token,cursor:0})
}
export async function setAccount(a){
  account=a
  await put('prefs','account',a)
  if(a) for(const n of notes.values()) await save({...n,pending:true})
}
async function download(a,n){
  for(const id of attachments(n.body)){
    if(await get('images',id)) continue
    const response=await api(a,'attachments/'+id)
    await put('images',id,await response.blob())
  }
}
export async function exchange(refresh){
  const a=account
  if(!a) return
  for(const n of [...notes.values()]){
    if(!n.pending||account!==a||notes.get(n.id)!==n) continue
    if(!n.deleted) for(const id of attachments(n.body)){
      const image=await get('images',id)
      if(!image) throw Error('Missing local image in '+n.title)
      await api(a,'attachments/'+id,'PUT',image)
    }
    const {conflicts}=await (await api(a,'sync/push','POST',{changes:[validate(n)]})).json()
    const winner=conflicts.length?validate(conflicts[0].winner):null
    if(winner&&!winner.deleted) await download(a,winner)
    if(account!==a||notes.get(n.id)!==n) continue
    if(winner&&!n.deleted) await change({...n,id:uuid(),title:'Conflict copy — '+n.title,conflict:true,sample:false})
    if(notes.get(n.id)===n) await save(winner||{...n,pending:false})
    refresh()
  }
  while(account===a){
    const page=await (await api(a,'sync/pull?since='+a.cursor)).json()
    for(const raw of page.changes){
      const n=validate(raw)
      if(!n.deleted) await download(a,n)
      if(account!==a) return
      const local=notes.get(n.id)
      if(!local?.pending) await save({...n,sample:local?.sample&&n.updatedAt===local.updatedAt})
    }
    if(account!==a) return
    a.cursor=page.cursor
    await put('prefs','account',a)
    refresh()
    if(!page.more) break
  }
}
