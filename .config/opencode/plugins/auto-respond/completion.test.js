import assert from "node:assert/strict"
import test from "node:test"
import { createCompletionHandler, summaryPrompt } from "./completion.js"

const user = (text) => ({ type: "user", content: [{ type: "text", text }] })
const assistant = (text) => ({ type: "assistant", finish: "stop", content: [{ type: "text", text }] })
const stopped = [user("Build it"), assistant("ALL_REQUIREMENTS_MET_AND_VERIFIED"), { type: "idle" }]

function setup({ messages = stopped, active = {}, jobs = [] } = {}) {
  const calls = []
  const client = {
    session: {
      switchAgent: async (input) => calls.push(["switchAgent", input]),
      prompt: async (input) => calls.push(["prompt", input]),
      active: async () => active,
      context: async () => messages,
    },
    experimental: { job: { list: async () => jobs.map((childSessionID) => ({ childSessionID })) } },
  }
  return { calls, ...createCompletionHandler({ client, source: "auto-respond" }) }
}

const summary = ["prompt", { sessionID: "ses_test", text: summaryPrompt, metadata: { source: "auto-respond" } }]

test("completion switches to review and requests the current-state summary", async () => {
  const { calls, complete } = setup()

  assert.equal(await complete("ses_test", 2), true)
  assert.deepEqual(calls, [["switchAgent", { sessionID: "ses_test", agent: "review" }], summary])
})

test("summaries wait at or above worker capacity", async () => {
  const { calls, complete } = setup()

  assert.equal(await complete("ses_test", 3), false)
  assert.deepEqual(calls, [["switchAgent", { sessionID: "ses_test", agent: "review" }]])
})

test("a waiting summary starts once a slot is free", async () => {
  const { calls, resumeSummary } = setup({ active: { ses_a: {}, ses_b: {} } })

  assert.equal(await resumeSummary("ses_test"), true)
  assert.deepEqual(calls, [summary])
})

test("a waiting summary stays queued at capacity", async () => {
  const { calls, resumeSummary } = setup({ active: { ses_a: {}, ses_b: {}, ses_c: {} } })

  assert.equal(await resumeSummary("ses_test"), false)
  assert.deepEqual(calls, [])
})

test("a requested or unrelated review gets no summary", async () => {
  for (const messages of [
    [...stopped, user(summaryPrompt), assistant("Current state ...")],
    [user("Review this"), assistant("No issues.")],
  ]) {
    const { calls, resumeSummary } = setup({ messages })
    assert.equal(await resumeSummary("ses_test"), false)
    assert.deepEqual(calls, [])
  }
})

test("a running review is left alone", async () => {
  const { calls, resumeSummary } = setup({ active: { ses_test: {} } })

  assert.equal(await resumeSummary("ses_test"), false)
  assert.deepEqual(calls, [])
})

test("the final summary covers the complete project handoff", () => {
  for (const fragment of [
    "Current state",
    "Verification",
    "Major hurdles",
    "Documentation",
    "Still needed",
    "unverified",
    "stale",
  ]) {
    assert.match(summaryPrompt, new RegExp(fragment))
  }
})
