import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {request} from 'node:http'
import {duplexPair} from 'node:stream'
import {once} from 'node:events'

test('HTTP shell, auth, owner-scoped feed, conflicts, images and deletion',async t=>{
  const dir=mkdtempSync(tmpdir()+'/floe-')
  process.env.DATA_DIR=dir
  process.env.ALLOW_REGISTRATION='true'
  const {server}=await import('../server/index.js')
  t.after(()=>{
    server.close()
    rmSync(dir,{recursive:true,force:true})
  })
  let transport
  try{
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    transport={host:'127.0.0.1',port:server.address().port}
  }catch(error){
    if(error.code!=='EPERM')throw error
    t.diagnostic('Socket binding prohibited. Running HTTP over a duplex stream pair.')
    transport={createConnection(){
      const [client,peer]=duplexPair({autoDestroy:false,allowHalfOpen:true})
      server.emit('connection',peer)
      return client
    }}
  }
  let token=''
  async function call(path,body,status=200){
    const raw=Buffer.isBuffer(body)
    const req=request({...transport,path,method:raw?'PUT':body?'POST':'GET',headers:{Authorization:'Bearer '+token,Connection:'close'}})
    req.end(raw?body:body?JSON.stringify(body):undefined)
    const [res]=await once(req,'response')
    const chunks=[]
    for await(const chunk of res)chunks.push(chunk)
    const bytes=Buffer.concat(chunks)
    assert.equal(res.statusCode,status,path+' '+bytes.toString().slice(0,120))
    return res.headers['content-type']==='application/json'?JSON.parse(bytes):bytes
  }
  assert.ok((await call('/api/health')).ok)
  assert.match(String(await call('/')),/app.js/)
  const worker=String(await call('/sw.js'))
  const shell=[...worker.matchAll(/'(\.\/[^']*)'/g)].map(m=>m[1].slice(1))
  assert.ok(shell.includes('/app.js'))
  for(const path of shell)await call(path)
  await call('/server/index.js',null,404)
  await call('/api/me',null,401)
  const credentials={username:'ada',password:'test-pass'}
  token=(await call('/api/auth/register',credentials)).token
  assert.equal((await call('/api/me')).username,'ada')
  await call('/api/auth/login',{...credentials,password:'wrong-pass'},401)
  token=(await call('/api/auth/login',credentials)).token
  const n={id:'a',title:'First',body:'Lake',updatedAt:4,deviceId:'b',kind:'note'}
  const push=note=>call('/api/sync/push',{changes:[note]})
  assert.deepEqual((await push(n)).conflicts,[])
  const {cursor,changes}=await call('/api/sync/pull?since=0')
  assert.equal(changes[0].body,'Lake')
  assert.equal((await push({...n,body:'Older',updatedAt:3})).conflicts[0].loser.body,'Older')
  assert.equal((await push({...n,deviceId:'a'})).conflicts[0].winner.deviceId,'b')
  assert.deepEqual((await push(n)).conflicts,[])
  const file='/api/attachments/ice'
  const data=Buffer.from([0,255,4])
  await call(file,data)
  assert.deepEqual(await call(file),data)
  await push({...n,deleted:true,updatedAt:5})
  assert.equal((await call('/api/sync/pull?since='+cursor)).changes[0].deleted,true)
  token=(await call('/api/auth/register',{...credentials,username:'bob'})).token
  assert.deepEqual((await call('/api/sync/pull')).changes,[])
  await call(file,null,404)
  await push(n)
  assert.equal((await call('/api/sync/pull')).changes[0].deleted,false)
})
