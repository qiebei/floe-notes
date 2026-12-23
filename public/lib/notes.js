export const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export const validId = s => typeof s==='string' && /^[\w-]{1,100}$/.test(s)
export const wins = (a,b) => !b || a.updatedAt>b.updatedAt || (a.updatedAt===b.updatedAt && a.deviceId>b.deviceId)
export const tags = s => [...new Set(s.toLowerCase().match(/(?:^|\s)#[\p{L}\p{N}_-]+/gu)?.map(x=>x.trim().slice(1)))]
export function score(n,q){
  const term=q.trim().toLowerCase()
  return 3*Number(n.title.toLowerCase().includes(term))+Number(n.body.toLowerCase().includes(term))
}
export function validate(n){
  if(!n || !validId(n.id) || !validId(n.deviceId) || !Number.isSafeInteger(n.updatedAt) ||
    n.updatedAt<0 || n.updatedAt>8640000000000000 || typeof n.title!=='string' || typeof n.body!=='string' ||
    !['diary','note'].includes(n.kind) || (n.kind==='diary' && !/^\d{4}-\d\d-\d\d$/.test(n.entryDate)) ||
    ['deleted','pinned','conflict'].some(k=>n[k]!=null && typeof n[k]!=='boolean'))
    throw Error('Invalid note')
  const {id,title,body,kind,entryDate,updatedAt,deviceId,deleted,pinned,conflict}=n
  return {id,title,body,kind,entryDate:kind==='diary'?entryDate:null,updatedAt,deviceId,deleted:!!deleted,pinned:!!pinned,conflict:!!conflict}
}
export const serialize=(notes,images={})=>JSON.stringify({version:1,notes:notes.filter(n=>!n.deleted).map(validate),images})
export function parseFile(name,data){
  if(/\.md$/i.test(name)){
    const m=data.match(/^# (.+)\r?\n/)
    return {notes:[{title:m?.[1]||name.slice(0,-3),body:m?data.slice(m[0].length).replace(/^\r?\n/,''):data,kind:'note'}],images:{}}
  }
  const {notes,images,version}=JSON.parse(data)
  if(version!==1 || !images || !Array.isArray(notes)) throw Error('Choose a Floe backup')
  return {notes:notes.map(validate),images}
}
export const combined=notes=>notes.filter(n=>!n.deleted).map(n=>'# '+(n.title||'Untitled')+'\n\n'+(n.entryDate?n.entryDate+'\n\n':'')+n.body).join('\n\n---\n\n')
export const attachments=body=>[...new Set([...body.matchAll(/\(attachment:([\w-]{1,100})\)/g)].map(m=>m[1]))]

function inline(s){
  return escape(s).replace(/`([^`]+)`|(!?)\[([^\]]*)\]\(([^\s()]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_/g,
    (all,code,img,label,url,bold,italic,em)=>{
      if(code) return '<code>'+code+'</code>'
      if(bold) return '<strong>'+bold+'</strong>'
      if(italic||em) return '<em>'+(italic||em)+'</em>'
      if(img && /^attachment:[\w-]+$/.test(url)) return '<img alt="'+label+'" data-id="'+url.slice(11)+'">'
      if(!/^https?:\/\//i.test(url)) return all
      return img?'<img loading="lazy" referrerpolicy="no-referrer" alt="'+label+'" src="'+url+'">':'<a rel="noreferrer" target="_blank" href="'+url+'">'+label+'</a>'
    })
}
export function markdown(body){
  let html='',list='',code=null,paragraph=[]
  function flush(){
    if(paragraph.length) html+='<p>'+paragraph.map(inline).join('<br>')+'</p>'
    paragraph=[]
    if(list) html+='</'+list+'>'
    list=''
  }
  for(const line of body.split(/\r?\n/)){
    if(line.startsWith('```')){
      flush()
      if(code) {html+='<pre><code>'+escape(code.join('\n'))+'</code></pre>'; code=null}
      else code=[]
    } else if(code) code.push(line)
    else {
      const item=line.match(/^([-*+]|\d+\.) (.*)/), h=line.match(/^(#{1,6}) (.*)/)
      if(item){
        const type=item[1].endsWith('.')?'ol':'ul'
        if(list!==type){flush();list=type;html+='<'+type+'>'}
        html+='<li>'+inline(item[2])+'</li>'
      } else {
        if(list) flush()
        if(!line.trim()||h||/^---+$/.test(line)||line.startsWith('>')){
          flush()
          if(h) html+='<h'+h[1].length+'>'+inline(h[2])+'</h'+h[1].length+'>'
          else if(line.startsWith('>')) html+='<blockquote>'+inline(line.slice(1).trim())+'</blockquote>'
          else if(line.trim()) html+='<hr>'
        } else paragraph.push(line)
      }
    }
  }
  flush()
  return html+(code?'<pre><code>'+escape(code.join('\n'))+'</code></pre>':'')
}
