import assert from "node:assert/strict"
import { mkdir, mkdtemp, readdir, rm, utimes } from "node:fs/promises"
import { join } from "node:path"
import test from "node:test"
import { createEventClaim, pruneClaims } from "./event-claim.js"

test("concurrent runtimes claim one event only once", async (test) => {
  const directory = await testDirectory(test)
  const event = { id: "evt_finished", type: "session.execution.succeeded" }
  const claims = await Promise.all(
    Array.from({ length: 20 }, () => createEventClaim({ directory })(event)),
  )

  assert.equal(claims.filter(Boolean).length, 1)
  assert.equal(await createEventClaim({ directory })(event), false)
  assert.equal(await createEventClaim({ directory })({ ...event, id: "evt_next" }), true)
})

test("claim cleanup removes only expired event directories", async (test) => {
  const directory = await testDirectory(test)
  const old = join(directory, "old")
  const current = join(directory, "current")
  await Promise.all([mkdir(old), mkdir(current)])
  const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
  await utimes(old, yesterday, yesterday)

  await pruneClaims(directory)
  assert.deepEqual(await readdir(directory), ["current"])
})

async function testDirectory(test) {
  const directory = await mkdtemp(join("/tmp/opencode", "session-attention-"))
  test.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}
