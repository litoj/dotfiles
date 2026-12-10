import assert from "node:assert/strict"
import test from "node:test"
import {
  isNoResponseAnswer,
  isTerminalFailure,
  responseFor,
} from "./rules.js"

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

test("matches only the standalone no-response answer", () => {
  assert.equal(isNoResponseAnswer("No response requested"), true)
  assert.equal(isNoResponseAnswer("  No response requested.  "), true)
  assert.equal(isNoResponseAnswer("No response requested by the user."), false)
  assert.equal(isNoResponseAnswer(""), false)
})

test("the no-response answer receives explicit recovery instructions", () => {
  const prompt = responseFor("No response requested", 0)

  assert.match(prompt, /must never repeat it/)
  assert.match(prompt, /record it as a user task/)
  assert.match(prompt, /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
})

test("normal answers receive the continuation prompt and full capacity waits", () => {
  assert.match(responseFor("", 0), /subagent slots available/)
  assert.match(responseFor("", 2), /0 subagent slots available/)
  assert.equal(responseFor("", 3), undefined)
  assert.equal(responseFor("ALL_REQUIREMENTS_MET_AND_VERIFIED", 0), undefined)
})
