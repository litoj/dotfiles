import assert from "node:assert/strict"
import test from "node:test"
import { createAutoResponder } from "./responder.js"

function fixture(overrides = {}) {
  const calls = []
  const client = {
    session: {
      get: async (input) => {
        calls.push(["get", input])
        return { agent: "auto", parentID: undefined, location: { directory: "/project" } }
      },
      context: async (input) => {
        calls.push(["context", input])
        return [
          { type: "user", content: [{ type: "text", text: "Original goal" }] },
          { type: "assistant", content: [{ type: "text", text: "Continue" }] },
        ]
      },
      active: async () => ({}),
      prompt: async (input) => calls.push(["prompt", input]),
    },
    experimental: {
      job: {
        list: async (input) => {
          calls.push(["jobs", input])
          return [{ childSessionID: "ses_one" }, { childSessionID: "ses_two" }]
        },
      },
    },
  }
  let enabled = true
  const respond = createAutoResponder({
    client,
    isEnabled: () => enabled,
    onStop: async (sessionID, activeWorkers) => calls.push(["stop", sessionID, activeWorkers]),
    settings: {
      stopAnswer: "DONE",
      responses: { 2: "Two agents", other: "Agents: {count}" },
    },
    ...overrides,
  })

  return {
    calls,
    client,
    respond,
    setEnabled: (value) => {
      enabled = value
    },
  }
}

test("a disabled responder does not read or modify the session", async () => {
  const state = fixture()
  state.setEnabled(false)

  await state.respond("ses_test", "/project")
  assert.deepEqual(state.calls, [])
})

test("a root session receives the response for its running-subagent count", async () => {
  const state = fixture()

  await state.respond("ses_test", "/project")
  assert.deepEqual(state.calls.at(-1), [
    "prompt",
    { sessionID: "ses_test", text: "Two agents", metadata: { source: "auto-respond" } },
  ])
  assert.deepEqual(state.calls.find(([name]) => name === "jobs"), [
    "jobs",
    { kind: "subagent", status: "running" },
  ])
})

test("the user currently writing is not interrupted", async () => {
  const state = fixture()
  state.client.session.context = async () => [
    { type: "user", content: [{ type: "text", text: "Original goal" }] },
    { type: "assistant", content: [{ type: "text", text: "Continue" }] },
    { type: "user", content: [{ type: "text", text: "Draft in progress" }] },
  ]

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), false)
})

test("child sessions and other locations are ignored", async (t) => {
  await t.test("child", async () => {
    const state = fixture()
    state.client.session.get = async () => ({ parentID: "ses_parent" })

    await state.respond("ses_child")
    assert.equal(state.calls.some(([name]) => name === "prompt"), false)
  })

  await t.test("other location", async () => {
    const state = fixture()

    await state.respond("ses_test", "/elsewhere")
    assert.equal(state.calls.some(([name]) => name === "prompt"), false)
  })
})

test("the stop answer sends no auto-prompt and reports the worker state", async () => {
  const state = fixture()
  state.client.session.context = async () => [
    { type: "user", content: [{ type: "text", text: "Original goal" }] },
    { type: "assistant", content: [{ type: "text", text: "DONE" }] },
  ]

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), false)
  assert.deepEqual(state.calls.at(-1), ["stop", "ses_test", 2])
})

test("disabling during a slow job read prevents the prompt", async () => {
  const state = fixture()
  const jobs = state.client.experimental.job.list
  state.client.experimental.job.list = async (input) => {
    state.setEnabled(false)
    return jobs(input)
  }

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), false)
})

test("only the custom primary mode is automated", async () => {
  const state = fixture()
  state.client.session.get = async () => ({
    agent: "build",
    parentID: undefined,
    location: { directory: "/project" },
  })

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "context" || name === "prompt"), false)
})

test("a running session is left alone", async () => {
  const state = fixture()
  state.client.session.active = async () => ({ ses_test: {} })

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "context" || name === "prompt"), false)
})

test("a new session without a user goal is not started", async () => {
  const state = fixture()
  state.client.session.context = async () => []

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), false)
})

test("an empty assistant answer still continues unfinished work", async () => {
  const state = fixture()
  state.client.session.context = async () => [
    { type: "user", content: [{ type: "text", text: "Original goal" }] },
    { type: "assistant", content: [] },
  ]

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), true)
})

test("another active auto primary consumes capacity without blocking other sessions", async () => {
  const state = fixture()
  state.client.session.active = async () => ({ ses_other: {} })
  state.client.experimental.job.list = async () => []

  await state.respond("ses_test", "/project")
  assert.deepEqual(state.calls.at(-1), [
    "prompt",
    { sessionID: "ses_test", text: "Agents: 1", metadata: { source: "auto-respond" } },
  ])
})

test("an active non-auto primary consumes shared capacity", async () => {
  const state = fixture()
  state.client.session.active = async () => ({ ses_other: {} })

  await state.respond("ses_test", "/project")
  assert.equal(state.calls.some(([name]) => name === "prompt"), false)
})
