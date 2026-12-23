import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {validate,validId,wins} from '../public/lib/notes.js'

const dir=process.env.DATA_DIR||'./data'
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(dir+'/floe.sqlite')
db.exec(`
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,key BLOB);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,owner INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS notes(seq INTEGER PRIMARY KEY AUTOINCREMENT,owner INTEGER,id TEXT,data TEXT,UNIQUE(owner,id));
 CREATE INDEX IF NOT EXISTS feed ON notes(owner,seq);
`)
const random=()=>randomBytes(32).toString('hex')
const hash=t=>createHash('sha256').update(t).digest('hex')
const derive=(p,s)=>new Promise((resolve,reject)=>scrypt(p,s,64,(err,key)=>err?reject(err):resolve(key)))
const attempts=new Map()
setInterval(()=>attempts.clear(),60000).unref()
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png'}
function check(ok,status=400,message='Invalid request'){
  if(!ok) throw Object.assign(Error(message),{status})
}
async function handle(req,res){
  const path=new URL(req.url,'http://localhost').pathname
  const route=req.method+' '+path
  function send(data,type){
    res.setHeader('Content-Type',type||'application/json')
    res.end(type?data:JSON.stringify(data))
  }
  res.setHeader('X-Content-Type-Options','nosniff')
  if(!path.startsWith('/api/')){
    const file=path==='/'?'/index.html':path
    const type=types[file.split('.').pop()]
    check(/^\/(lib\/)?[\w-]+\.\w+$/.test(file)&&typeof type==='string',404,'Missing file')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: https: http:; connect-src 'self' https: http:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    return send(readFileSync(new URL('../public'+file,import.meta.url)),type)
  }
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Access-Control-Allow-Origin','*')
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type')
  res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS')
  if(req.method==='OPTIONS') return res.end()
  if(route==='GET /api/health') return send({ok:true})
  async function read(raw=false){
    let size=0
    const chunks=[]
    for await(const chunk of req){
      size+=chunk.length
      check(size<=10*1024*1024,413,'Request exceeds 10 MiB')
      chunks.push(chunk)
    }
    const data=Buffer.concat(chunks)
    if(raw) return data
    try{return JSON.parse(data)}catch{check(false)}
  }
  if(['POST /api/auth/register','POST /api/auth/login'].includes(route)){
    const ip=req.socket.remoteAddress
    attempts.set(ip,(attempts.get(ip)||0)+1)
    check(attempts.get(ip)<=20,429,'Try again in a minute')
    const {username,password}=await read()||{}
    check(typeof username==='string'&&username.trim()&&username.length<=100&&typeof password==='string'&&password.length>=8&&password.length<=1024,400,'Enter a username and at least eight password characters')
    let user=db.prepare('SELECT * FROM users WHERE name=?').get(username)
    if(path.endsWith('/register')){
      check(!['false','0'].includes(process.env.ALLOW_REGISTRATION),403,'Registration closed')
      const salt=random(),key=await derive(password,salt)
      const result=db.prepare('INSERT OR IGNORE INTO users(name,salt,key) VALUES(?,?,?)').run(username,salt,key)
      check(result.changes,409,'Username taken')
      user={id:result.lastInsertRowid}
    }else{
      const key=await derive(password,user?.salt||random())
      check(user&&timingSafeEqual(key,user.key),401,'Incorrect username or password')
    }
    const token=random()
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),user.id,Date.now()+30*86400000)
    return send({token,username})
  }
  const token=req.headers.authorization?.match(/^Bearer (\w+)$/)?.[1]
  const user=token&&db.prepare('SELECT id,name FROM users JOIN sessions ON owner=id WHERE hash=? AND expires>?').get(hash(token),Date.now())
  check(user,401,'Sign in again')
  const uid=user.id
  if(route==='GET /api/me') return send({username:user.name})
  if(route==='GET /api/sync/pull'){
    const since=Number(new URL(req.url,'http://localhost').searchParams.get('since'))
    check(Number.isSafeInteger(since)&&since>=0)
    const rows=db.prepare('SELECT seq,data FROM notes WHERE owner=? AND seq>? ORDER BY seq LIMIT 100').all(uid,since)
    return send({changes:rows.map(r=>JSON.parse(r.data)),cursor:rows.at(-1)?.seq??since,more:rows.length===100})
  }
  if(route==='POST /api/sync/push'){
    const body=await read()
    check(Array.isArray(body?.changes)&&body.changes.length<=100)
    let changes
    try{changes=body.changes.map(validate)}catch{check(false)}
    const conflicts=[]
    db.exec('BEGIN IMMEDIATE')
    try{
      for(const n of changes){
        const prev=db.prepare('SELECT data FROM notes WHERE owner=? AND id=?').get(uid,n.id)
        const old=prev&&JSON.parse(prev.data)
        if(wins(n,old)) db.prepare('INSERT OR REPLACE INTO notes(owner,id,data) VALUES(?,?,?)').run(uid,n.id,JSON.stringify(n))
        else if(wins(old,n)||JSON.stringify(n)!==prev.data) conflicts.push({loser:n,winner:old,conflict:true})
      }
      db.exec('COMMIT')
    }catch(err){db.exec('ROLLBACK');throw err}
    return send({conflicts})
  }
  const id=path.split('/')[3]
  if(path==='/api/attachments/'+id&&validId(id)){
    const file=dir+'/'+uid+'-'+id
    if(req.method==='PUT'){
      const bytes=await read(true)
      const type=req.headers['content-type']||''
      writeFileSync(file,bytes)
      writeFileSync(file+'.type',/^image\/[a-z0-9.+-]+$/i.test(type)?type:'application/octet-stream')
      return send({ok:true})
    }
    if(req.method==='GET') return send(readFileSync(file),readFileSync(file+'.type','utf8'))
  }
  check(false,404,'Unknown route')
}
export const server=createServer((req,res)=>handle(req,res).catch(err=>{
  const status=err.status||(err.code==='ENOENT'?404:500)
  if(status===500) console.error(err)
  res.writeHead(status,{'Content-Type':'application/json'})
  res.end(JSON.stringify({error:err.status?err.message:status===404?'Missing file':'Server error'}))
}))
if(process.argv[1]===decodeURIComponent(new URL(import.meta.url).pathname)) server.listen(Number(process.env.PORT??3000),function(){console.log('Floe listening on '+this.address().port)})
