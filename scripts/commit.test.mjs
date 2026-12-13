import test from 'node:test'
import assert from 'node:assert/strict'
import { valid } from './commit.mjs'
test('commit references match the branch', () => {
  const check = msg => valid(msg,'feat/17-room')
  assert.ok(check('feat(room): join\n\nRefs #17'))
  for (const msg of ['join\n\nRefs #17','feat: join\n\nRefs #1','feat: join Refs #17','feat: join\n\nRefs #170'])
    assert.equal(check(msg),false)
})
