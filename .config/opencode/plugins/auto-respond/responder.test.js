import assert from "node:assert/strict"
import test from "node:test"
import { createAutoResponder } from "./responder.js"
import { summaryPrompt } from "./rules.js"

function setup(messages, active = {}) {
  const prompts = []
  const switches = []
  const client = {
    session: {
      active: async () => active,
      context: async () => messages,
      prompt: async (input) => prompts.push(input),
      switchAgent: async (input) => switches.push(input),
    },
    experimental: { job: { list: async () => [] } },
  }
  const { continueAgentic, resumeSummary } = createAutoResponder({ client })
  return { respond: continueAgentic, resumeSummary, prompts, switches }
}

const user = { type: "user", content: [{ type: "text", text: "Continue" }] }
const answer = (text) => ({ type: "assistant", finish: "stop", content: [{ type: "text", text }] })
const stopped = [user, answer("ALL_REQUIREMENTS_MET_AND_VERIFIED"), { type: "idle" }]
const summary = { sessionID: "ses_test", text: summaryPrompt, metadata: { source: "auto-respond" } }
const full = { ses_a: {}, ses_b: {}, ses_c: {} }

test("a terminal failure is left interrupted instead of prompting again", async () => {
  const { respond, prompts } = setup([
    user,
    {
      type: "assistant",
      finish: "error",
      error: { type: "provider.chatgpt-limit", message: "ChatGPT usage limit reached." },
      content: [],
    },
  ])

  await respond("ses_test")

  assert.deepEqual(prompts, [])
})

test("a deliberate interrupt is resumed with the continuation prompt", async () => {
  const { respond, prompts } = setup([
    user,
    {
      type: "assistant",
      finish: "error",
      error: { type: "aborted", message: "Step interrupted" },
      content: [],
    },
  ])

  await respond("ses_test")

  assert.equal(prompts.length, 1)
  assert.match(prompts[0].text, /not allowed to stop working/)
})

test("the no-response answer receives the recovery prompt", async () => {
  const { respond, prompts } = setup([
    user,
    {
      type: "assistant",
      finish: "stop",
      content: [{ type: "text", text: "No response requested" }],
    },
  ])

  await respond("ses_test")

  assert.equal(prompts.length, 1)
  assert.match(prompts[0].text, /must never repeat it/)
  assert.match(prompts[0].text, /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
})

const finished = [
  user,
  { type: "assistant", finish: "stop", content: [{ type: "text", text: "Done for now." }] },
]

test("a running session is left alone", async () => {
  const { respond, prompts } = setup(finished, { ses_test: {} })

  assert.equal(await respond("ses_test"), false)
  assert.deepEqual(prompts, [])
})

test("the idling session is continued and its own slot counts as free", async () => {
  const { respond, prompts } = setup(finished, { ses_test: {}, ses_other: {} })

  assert.equal(await respond("ses_test", "ses_test"), true)
  assert.equal(prompts.length, 1)
  assert.match(prompts[0].text, /1 subagent slots available/)
})

test("a compacted session without user messages is continued", async () => {
  const { respond, prompts } = setup([
    { type: "compaction" },
    { type: "synthetic", text: "background result" },
    { type: "assistant", finish: "stop", content: [{ type: "text", text: "Done for now." }] },
    { type: "idle", outcome: "succeeded" },
  ])

  assert.equal(await respond("ses_test"), true)
  assert.equal(prompts.length, 1)
})

test("a session without any answer or with unanswered input is left alone", async () => {
  for (const messages of [[], [...finished, user]]) {
    const { respond, prompts } = setup(messages)
    assert.equal(await respond("ses_test"), false)
    assert.deepEqual(prompts, [])
  }
})

test("continuations wait at full capacity", async () => {
  const { respond, prompts } = setup(finished, full)

  assert.equal(await respond("ses_test"), false)
  assert.deepEqual(prompts, [])
})

test("the stop answer switches to review and requests the summary", async () => {
  const { respond, prompts, switches } = setup(stopped)

  assert.equal(await respond("ses_test"), true)
  assert.deepEqual(switches, [{ sessionID: "ses_test", agent: "review" }])
  assert.deepEqual(prompts, [summary])
})

test("the stop answer switches to review even when the summary must wait", async () => {
  const { respond, prompts, switches } = setup(stopped, full)

  assert.equal(await respond("ses_test"), false)
  assert.deepEqual(switches, [{ sessionID: "ses_test", agent: "review" }])
  assert.deepEqual(prompts, [])
})

test("a waiting summary starts once a slot is free", async () => {
  const { resumeSummary, prompts } = setup(stopped, { ses_a: {}, ses_b: {} })

  assert.equal(await resumeSummary("ses_test"), true)
  assert.deepEqual(prompts, [summary])
})

test("a waiting summary stays queued at capacity", async () => {
  const { resumeSummary, prompts } = setup(stopped, full)

  assert.equal(await resumeSummary("ses_test"), false)
  assert.deepEqual(prompts, [])
})

test("a delivered, typed over or unrelated review gets no summary", async () => {
  for (const messages of [
    [...stopped, { type: "compaction" }, answer("Current state ...")],
    [...stopped, user],
    [user, answer("No issues.")],
  ]) {
    const { resumeSummary, prompts } = setup(messages)
    assert.equal(await resumeSummary("ses_test"), false)
    assert.deepEqual(prompts, [])
  }
})

test("a running review is left alone", async () => {
  const { resumeSummary, prompts } = setup(stopped, { ses_test: {} })

  assert.equal(await resumeSummary("ses_test"), false)
  assert.deepEqual(prompts, [])
})
