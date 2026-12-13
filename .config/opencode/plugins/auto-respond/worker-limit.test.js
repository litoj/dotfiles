import assert from "node:assert/strict"
import test from "node:test"
import { createWorkerLimit, readWorkerState } from "./worker-limit.js"

function fixture(active, jobs = []) {
  const calls = []
  const client = {
    session: { active: async () => active },
    experimental: {
      job: {
        list: async (input) => {
          calls.push(["jobs", input])
          return jobs.map((childSessionID) => ({ childSessionID }))
        },
      },
    },
  }
  const interrupt = async (input) => calls.push(["interrupt", input])
  return { calls, enforce: createWorkerLimit({ client, interrupt }), client }
}

test("only successful subagent dispatches invoke the worker limit", async () => {
  const state = fixture({ ses_parent: {}, ses_child: {} }, ["ses_child"])

  await state.enforce({ tool: "shell", status: "completed", sessionID: "ses_parent" })
  await state.enforce({ tool: "subagent", status: "error", sessionID: "ses_parent" })
  assert.deepEqual(state.calls, [])
})

test("three workers leave the dispatching primary running", async () => {
  const state = fixture(
    { ses_parent: {}, ses_one: {}, ses_two: {} },
    ["ses_one", "ses_two"],
  )

  await state.enforce({ tool: "subagent", status: "completed", sessionID: "ses_parent" })
  assert.equal(state.calls.some(([name]) => name === "interrupt"), false)
})

test("a fourth worker interrupts only the dispatching primary without resuming queued work", async () => {
  const state = fixture(
    { ses_parent: {}, ses_one: {}, ses_two: {}, ses_three: {} },
    ["ses_one", "ses_two", "ses_three"],
  )

  await state.enforce({ tool: "subagent", status: "completed", sessionID: "ses_parent" })
  assert.deepEqual(state.calls.at(-1), ["interrupt", { sessionID: "ses_parent", resume: false }])
})

test("active sessions and subagent jobs are deduplicated", async () => {
  const state = fixture({ ses_parent: {}, ses_child: {} }, ["ses_child"])

  const workers = await readWorkerState(state.client)
  assert.equal(workers.count, 2)
  assert.deepEqual(state.calls[0], ["jobs", { kind: "subagent", status: "running" }])
})

test("all primary modes and subagent jobs consume the same global capacity", async () => {
  const state = fixture(
    { ses_auto: {}, ses_review: {}, ses_child: {} },
    ["ses_child"],
  )

  const workers = await readWorkerState(state.client)
  assert.equal(workers.count, 3)
})

test("the idling session no longer consumes capacity", async () => {
  const state = fixture({ ses_auto: {}, ses_child: {} }, ["ses_child"])

  assert.equal((await readWorkerState(state.client, "ses_child")).count, 1)
  assert.equal((await readWorkerState(state.client, "ses_auto")).count, 1)
})
