import assert from 'node:assert/strict'
import {probe} from '../probe.mjs'
await probe(async get=>{
  for(const path of ['/missing','/other?secret=1']){
    const r=await get(path)
    assert.equal(r.status,404)
    assert.match(r.headers.get('content-type')||'',/^application\/json/)
    assert.deepEqual(await r.json(),{error:'Not found'})
  }
})
