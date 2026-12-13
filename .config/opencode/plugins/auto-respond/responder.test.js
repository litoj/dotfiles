import assert from "node:assert/strict"
import test from "node:test"
import { createAutoResponder } from "./responder.js"

const session = {
  id: "ses_test",
  parentID: null,
  agent: "agentic",
  location: { directory: "/project" },
}

function setup(messages, active = {}) {
  const prompts = []
  const client = {
    session: {
      get: async () => session,
      active: async () => active,
      context: async () => messages,
      prompt: async (input) => prompts.push(input),
    },
    experimental: { job: { list: async () => [] } },
  }
  const respond = createAutoResponder({ client })
  return { respond, prompts }
}

const user = { type: "user", content: [{ type: "text", text: "Continue" }] }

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

test("a session without any answer is left alone", async () => {
  const { respond, prompts } = setup([])

  assert.equal(await respond("ses_test"), false)
  assert.deepEqual(prompts, [])
})
