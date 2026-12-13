import assert from 'node:assert/strict'
import {probe} from '../probe.mjs'
await probe(async get=>{
  for(const path of ['/','/unknown'])
    assert.equal((await get(path)).headers.get('x-content-type-options'),'nosniff')
})
