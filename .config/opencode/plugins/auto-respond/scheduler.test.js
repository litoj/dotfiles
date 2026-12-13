import assert from "node:assert/strict"
import test from "node:test"
import { createAutoScheduler } from "./scheduler.js"

test("every auto root of every location is scheduled on every run across all pages", async () => {
  const requests = []
  const responses = []
  const client = {
    session: {
      list: async (input) => {
        requests.push(input)
        if (input.cursor === "next") {
          return { data: [{ id: "ses_two", agent: "agentic" }], cursor: {} }
        }
        return {
          data: [
            { id: "ses_one", agent: "agentic" },
            { id: "ses_build", agent: "build" },
          ],
          cursor: { next: "next" },
        }
      },
    },
  }
  const schedule = createAutoScheduler({
    client,
    handlers: { agentic: async (sessionID) => responses.push(sessionID) },
  })

  await schedule()
  await schedule()

  assert.deepEqual(responses, ["ses_one", "ses_two", "ses_one", "ses_two"])
  assert.deepEqual(requests[0], {
    parentID: null,
    archived: false,
    limit: 100,
  })
  assert.deepEqual(requests[1], { cursor: "next", limit: 100 })
})

test("continuations take free slots before summaries", async () => {
  const calls = []
  const client = {
    session: {
      list: async () => ({
        data: [
          { id: "ses_review", agent: "review" },
          { id: "ses_one", agent: "agentic" },
        ],
        cursor: {},
      }),
    },
  }
  const schedule = createAutoScheduler({
    client,
    handlers: {
      agentic: async (sessionID) => calls.push(sessionID),
      review: async (sessionID) => calls.push(sessionID),
    },
  })

  await schedule()

  assert.deepEqual(calls, ["ses_one", "ses_review"])
})

test("one failed session does not prevent the other sessions from running", async () => {
  const responses = []
  const errors = []
  const client = {
    session: {
      list: async () => ({
        data: [
          { id: "ses_one", agent: "agentic" },
          { id: "ses_two", agent: "agentic" },
        ],
        cursor: {},
      }),
    },
  }
  const schedule = createAutoScheduler({
    client,
    handlers: {
      agentic: async (sessionID) => {
        if (sessionID === "ses_one") throw new Error("Unavailable")
        responses.push(sessionID)
      },
    },
    onError: (sessionID, error) => errors.push([sessionID, error.message]),
  })

  await schedule()

  assert.deepEqual(responses, ["ses_two"])
  assert.deepEqual(errors, [["ses_one", "Unavailable"]])
})

test("the idling session counts as free until it is continued", async () => {
  const calls = []
  const client = {
    session: {
      list: async () => ({
        data: [
          { id: "ses_one", agent: "agentic" },
          { id: "ses_idle", agent: "agentic" },
          { id: "ses_review", agent: "review" },
        ],
        cursor: {},
      }),
    },
  }
  const handle = async (sessionID, idleID) => {
    calls.push([sessionID, idleID])
    return sessionID === "ses_idle"
  }
  const schedule = createAutoScheduler({ client, handlers: { agentic: handle, review: handle } })

  await schedule("ses_idle")

  assert.deepEqual(calls, [
    ["ses_one", "ses_idle"],
    ["ses_idle", "ses_idle"],
    ["ses_review", undefined],
  ])
})
