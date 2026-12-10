import assert from "node:assert/strict"
import test from "node:test"
import { createAutoResponder } from "./responder.js"

const session = {
  id: "ses_test",
  parentID: null,
  agent: "agentic",
  location: { directory: "/project" },
}

function setup(messages) {
  const prompts = []
  const client = {
    session: {
      get: async () => session,
      active: async () => ({}),
      context: async () => messages,
      prompt: async (input) => prompts.push(input),
    },
    experimental: { job: { list: async () => [] } },
  }
  const respond = createAutoResponder({ client, isEnabled: () => true })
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

  await respond("ses_test", "/project")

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

  await respond("ses_test", "/project")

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

  await respond("ses_test", "/project")

  assert.equal(prompts.length, 1)
  assert.match(prompts[0].text, /must never repeat it/)
  assert.match(prompts[0].text, /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
})
