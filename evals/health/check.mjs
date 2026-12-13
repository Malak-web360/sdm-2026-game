import assert from 'node:assert/strict'
import {probe} from '../probe.mjs'
await probe(async get=>{
  const r=await get('/health')
  assert.equal(r.status,200)
  assert.match(r.headers.get('content-type')||'',/^application\/json/)
  assert.deepEqual(await r.json(),{ok:true})
})
