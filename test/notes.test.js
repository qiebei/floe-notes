import test from 'node:test'
import assert from 'node:assert/strict'
import {markdown,tags,score,wins,parseFile,serialize,combined,attachments} from '../public/lib/notes.js'

const note={id:'1',kind:'note',title:'Lake',body:'Morning #lake #春天',updatedAt:5,deviceId:'a'}
test('Markdown blocks, inline styles and literal code',()=>{
  const html=markdown('# Head\n\n**bold** *italic* `x`\n- one\n- two\n1. three\n> quote\n---\n```js\n<b>\n```\n[x](https://example.org)\n![x](attachment:ice)')
  for(const expected of ['<h1>Head</h1>','<strong>bold</strong>','<em>italic</em>','<code>x</code>','<ul><li>one</li><li>two</li></ul>','<ol>','<blockquote>quote</blockquote>','<hr>','<pre><code>&lt;b&gt;','href="https://example.org"','data-id="ice"']) assert.ok(html.includes(expected),expected)
  assert.deepEqual(attachments('![x](attachment:ice)'),['ice'])
})
test('raw HTML and active URL schemes stay inert',()=>{
  const html=markdown('<script>x</script> [x](javascript:alert) ![x](data:text/html,x)\n```\n<img>')
  assert.doesNotMatch(html,/<script|<img|href=|src=/)
  assert.match(html,/&lt;script&gt;/)
})
test('Unicode tags and title-weighted search',()=>{
  assert.deepEqual(tags('## Head #Tag #tag #春天 a#b'),['tag','春天'])
  assert.ok(score(note,'LAKE')>score(note,'morning'))
  assert.equal(score(note,'ice'),0)
})
test('merge orders updates and treats retries as equal',()=>{
  assert.ok(wins(note,null))
  assert.ok(wins({...note,deviceId:'b'},note))
  assert.ok(!wins(note,note))
  assert.ok(wins({...note,deleted:true,updatedAt:6},note))
})
test('JSON preserves images, Markdown exports live text',()=>{
  const notes=[note,{...note,deleted:true}]
  const data=parseFile('all.json',serialize(notes,{pic:'data:image/png;base64,YQ=='}))
  assert.equal(data.notes.length,1)
  assert.equal(data.images.pic,'data:image/png;base64,YQ==')
  assert.deepEqual(parseFile('one.md',combined(notes)).notes[0],{title:'Lake',body:note.body,kind:'note'})
  assert.throws(()=>parseFile('bad.json','{}'))
})
