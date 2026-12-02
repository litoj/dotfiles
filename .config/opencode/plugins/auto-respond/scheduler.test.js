import assert from "node:assert/strict"
import test from "node:test"
import { createAutoScheduler, watchAutoSessions } from "./scheduler.js"

test("every idle auto root is scheduled on every run across all pages", async () => {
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
    directory: "/project",
    respond: async (sessionID, directory) => responses.push([sessionID, directory]),
  })

  await schedule()
  await schedule()

  assert.deepEqual(responses, [
    ["ses_one", "/project"],
    ["ses_two", "/project"],
    ["ses_one", "/project"],
    ["ses_two", "/project"],
  ])
  assert.deepEqual(requests[0], {
    directory: "/project",
    parentID: null,
    archived: false,
    limit: 100,
  })
  assert.deepEqual(requests[1], { cursor: "next", limit: 100 })
})

test("summaries resume after each scheduling pass", async () => {
  const calls = []
  const client = {
    session: {
      list: async () => ({
        data: [{ id: "ses_one", agent: "agentic" }],
        cursor: {},
      }),
    },
  }
  const schedule = createAutoScheduler({
    client,
    directory: "/project",
    respond: async () => calls.push("respond"),
    resumeSummaries: async () => calls.push("summary"),
  })

  await schedule()
  await schedule()

  assert.deepEqual(calls, ["respond", "summary", "respond", "summary"])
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
    directory: "/project",
    respond: async (sessionID) => {
      if (sessionID === "ses_one") throw new Error("Unavailable")
      responses.push(sessionID)
    },
    onError: (sessionID, error) => errors.push([sessionID, error.message]),
  })

  await schedule()

  assert.deepEqual(responses, ["ses_two"])
  assert.deepEqual(errors, [["ses_one", "Unavailable"]])
})

test("successful events from every location resume scheduling", async () => {
  const calls = []
  const events = [
    { type: "session.execution.succeeded", location: { directory: "/elsewhere" } },
    { type: "session.execution.failed", location: { directory: "/project" } },
    { type: "session.execution.succeeded", location: { directory: "/project" } },
  ]

  await watchAutoSessions({
    events: (async function* () {
      yield* events
    })(),
    signal: new AbortController().signal,
    run: async () => calls.push("run"),
  })

  assert.deepEqual(calls, ["run", "run"])
})
