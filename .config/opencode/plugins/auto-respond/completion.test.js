import assert from "node:assert/strict"
import test from "node:test"
import { createCompletionHandler, summaryPrompt } from "./completion.js"

test("completion switches to review and requests the current-state summary before resuming others", async () => {
  const calls = []
  const complete = createCompletionHandler({
    session: {
      switchAgent: async (input) => calls.push(["switchAgent", input]),
      prompt: async (input) => calls.push(["prompt", input]),
    },
    onCompleted: async (sessionID) => calls.push(["completed", sessionID]),
    resumeIdle: async () => calls.push(["resumeIdle"]),
    source: "auto-respond",
  })

  await complete("ses_test")
  assert.deepEqual(calls, [
    ["completed", "ses_test"],
    ["switchAgent", { sessionID: "ses_test", agent: "review" }],
    [
      "prompt",
      { sessionID: "ses_test", text: summaryPrompt, metadata: { source: "auto-respond" } },
    ],
    ["resumeIdle"],
  ])
})

test("other conversations resume even when starting the summary fails", async () => {
  let resumed = false
  const complete = createCompletionHandler({
    session: {
      switchAgent: async () => {
        throw new Error("Unavailable")
      },
      prompt: async () => assert.fail("The summary cannot run without its agent"),
    },
    onCompleted: async () => {},
    resumeIdle: async () => {
      resumed = true
    },
    source: "auto-respond",
  })

  await assert.rejects(complete("ses_test"), /Unavailable/)
  assert.equal(resumed, true)
})

test("summaries wait at or above worker capacity", async () => {
  const calls = []
  const complete = createCompletionHandler({
    session: {
      switchAgent: async (input) => calls.push(["switchAgent", input]),
      prompt: async () => assert.fail("The summary must wait for a free worker slot"),
    },
    onCompleted: async (sessionID) => calls.push(["completed", sessionID]),
    deferSummary: async (sessionID) => calls.push(["deferred", sessionID]),
    resumeIdle: async () => calls.push(["resumeIdle"]),
    source: "auto-respond",
  })

  await complete("ses_test", 3)
  await complete("ses_other", 4)
  assert.deepEqual(calls, [
    ["completed", "ses_test"],
    ["switchAgent", { sessionID: "ses_test", agent: "review" }],
    ["deferred", "ses_test"],
    ["resumeIdle"],
    ["completed", "ses_other"],
    ["switchAgent", { sessionID: "ses_other", agent: "review" }],
    ["deferred", "ses_other"],
    ["resumeIdle"],
  ])
})

test("other primaries do not block a summary while global capacity remains", async () => {
  const calls = []
  const complete = createCompletionHandler({
    session: {
      switchAgent: async (input) => calls.push(["switchAgent", input]),
      prompt: async (input) => calls.push(["prompt", input]),
    },
    onCompleted: async () => {},
    deferSummary: async () => assert.fail("A free worker slot must start the summary"),
    resumeIdle: async () => calls.push(["resumeIdle"]),
    source: "auto-respond",
  })

  await complete("ses_test", 2)
  assert.equal(calls.some(([name]) => name === "prompt"), true)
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
