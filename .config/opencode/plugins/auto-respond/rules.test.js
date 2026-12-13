import assert from "node:assert/strict"
import test from "node:test"
import { isTerminalFailure, responseFor, summaryPrompt } from "./rules.js"

test("terminal failures stop the session except for deliberate interrupts", () => {
  assert.equal(
    isTerminalFailure({
      finish: "error",
      error: { type: "provider.chatgpt-limit", message: "ChatGPT usage limit reached." },
    }),
    true,
  )
  assert.equal(
    isTerminalFailure({
      finish: "error",
      error: { type: "aborted", message: "Step interrupted" },
    }),
    false,
  )
  assert.equal(isTerminalFailure({ finish: "stop" }), false)
  assert.equal(isTerminalFailure(undefined), false)
})

test("only the standalone no-response answer receives the recovery prompt", () => {
  for (const answer of ["No response requested", "No response requested."]) {
    const prompt = responseFor(answer, 0)
    assert.match(prompt, /must never repeat it/)
    assert.match(prompt, /record it as a user task/)
    assert.match(prompt, /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
  }
  assert.match(responseFor("No response requested by the user.", 0), /subagent slots available/)
})

test("the continuation prompt offers the slots left after the continued session", () => {
  assert.match(responseFor("", 0), /2 subagent slots available/)
  assert.match(responseFor("", 2), /0 subagent slots available/)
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
