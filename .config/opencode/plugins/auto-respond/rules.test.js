import assert from "node:assert/strict"
import test from "node:test"
import { latestAssistantText, responseFor, policy } from "./rules.js"

const settings = {
  stopAnswer: "DONE",
  responses: {
    0: "Idle",
    2: "Two agents",
    other: "Agents: {count}",
  },
}

test("the stop answer suppresses every response", () => {
  assert.equal(responseFor("  DONE\n", 0, settings), undefined)
})

test("the active-worker count selects its response", () => {
  assert.equal(responseFor("Continue", 0, settings), "Idle")
  assert.equal(responseFor("Continue", 2, settings), "Two agents")
})

test("a fallback receives the remaining subagent slots", () => {
  assert.equal(responseFor("Continue", 1, settings), "Agents: 1")
  assert.equal(responseFor("Continue", 4, settings), undefined)
})

test("an unmatched count sends nothing without a fallback", () => {
  assert.equal(responseFor("Continue", 1, { responses: { 0: "Idle" } }), undefined)
})

test("the exact stop answer prevents an unintended stop", () => {
  assert.equal(responseFor(policy.stopAnswer, 0), undefined)
  assert.match(responseFor("Continue", 0), /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
})

test("prompts reserve one worker slot for the continuing primary", () => {
  for (const [count, availability] of [
    [0, "After this continuation starts, 2 subagent slots remain available."],
    [1, "After this continuation starts, 1 subagent slot remains available."],
    [2, "This continuation uses the last worker slot. Do not dispatch subagents."],
  ]) {
    const response = responseFor("Unfinished", count)
    assert.match(response, new RegExp(availability))
    assert.match(response, /Review the relevant code/)
    assert.match(response, /Make a plan/)
    assert.match(response, /without any deviation/)
    assert.match(response, /Start again from point 1/)
    assert.match(response, /ALL_REQUIREMENTS_MET_AND_VERIFIED/)
  }
})

test("a full worker pool keeps the primary idle", () => {
  assert.equal(responseFor("Unfinished", 3), undefined)
  assert.equal(responseFor("Unfinished", 4), undefined)
})

test("only text from the latest assistant message is evaluated", () => {
  const messages = [
    { type: "assistant", content: [{ type: "text", text: "Old answer" }] },
    { type: "user", content: [{ type: "text", text: "Next" }] },
    {
      type: "assistant",
      content: [
        { type: "reasoning", text: "Hidden" },
        { type: "text", text: "First" },
        { type: "tool", text: "Ignored" },
        { type: "text", text: "Second" },
      ],
    },
  ]

  assert.equal(latestAssistantText(messages), "First\nSecond")
  assert.equal(latestAssistantText([]), "")
})
