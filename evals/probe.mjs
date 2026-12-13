import {createAppServer} from '../src/server.ts'
import {once} from 'node:events'
import assert from 'node:assert/strict'
export async function probe(check){
  const server=createAppServer().listen(0,'127.0.0.1')
  await once(server,'listening')
  try {
    const get=path=>globalThis.fetch('http://127.0.0.1:'+server.address().port+path)
    const home=await get('/')
    assert.equal(home.status,200)
    assert.match(await home.text(),/SDM 2026 Game/)
    await check(get)
  } finally {server.close()}
}
