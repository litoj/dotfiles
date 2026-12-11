import assert from "node:assert/strict"
import test from "node:test"
import { createAttention, hasRunningSubagents, resolveRoot } from "./attention.js"

const sessions = {
  child: { id: "child", parentID: "root", location: { directory: "/project" } },
  root: { id: "root", location: { directory: "/project" } },
}
const getSession = async ({ sessionID }) => sessions[sessionID]

test("a running TUI receives the root session and native focus", async () => {
  const calls = []
  const { attend } = createAttention({
    desktop: {
      find: async (directory) => {
        calls.push(["find", directory])
        return { pid: 42, windowPid: 50 }
      },
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("An available TUI must not launch another terminal"),
    },
    getSession,
    emit: async (type, data) => calls.push([type, data]),
    newRequestID: () => "request",
    claimTimeout: 1,
  })

  await attend({
    type: "form.created",
    location: { directory: "/project" },
    data: { form: { sessionID: "root" } },
  })
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["find", "/project"],
    ["focus", { pid: 42, windowPid: 50 }],
    ["focus", { pid: 42, sessionID: "root" }],
  ])
})

test("an unavailable TUI launches the root session in its location", async () => {
  const calls = []
  const { attend } = createAttention({
    desktop: {
      find: async () => undefined,
      launch: async (input) => calls.push(["launch", input]),
      focus: async () => assert.fail("A new terminal handles its own initial focus"),
    },
    getSession,
    emit: async (type, data) => calls.push([type, data]),
    newRequestID: () => "request",
    claimTimeout: 1,
  })

  await attend({ data: { sessionID: "root" } })
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["launch", { directory: "/project", sessionID: "root" }],
  ])
})

test("subagent events are ignored", async () => {
  const { attend } = createAttention({
    desktop: {
      find: async () => assert.fail("subagents must not select a client"),
      focus: async () => assert.fail("subagents must not jump focus"),
      launch: async () => assert.fail("subagents must not open a terminal"),
    },
    getSession,
    emit: async () => assert.fail("subagents must not emit focus"),
  })

  await attend({
    type: "session.execution.succeeded",
    location: { directory: "/project" },
    data: { sessionID: "child" },
  })
})

for (const type of ["session.execution.succeeded", "form.created", "permission.asked"]) {
  test(`${type} ignores an auto root before focus work`, async () => {
    const { attend } = createAttention({
      desktop: {
        find: async () => assert.fail("auto sessions must not select a client"),
        focus: async () => assert.fail("auto sessions must not jump focus"),
        launch: async () => assert.fail("auto sessions must not open a terminal"),
      },
      getSession: async () => ({ ...sessions.root, agent: "agentic" }),
      emit: async () => assert.fail("auto sessions must not emit focus"),
      hasRunningWork: async () => assert.fail("auto sessions must not check running work"),
    })

    await attend({
      type,
      location: { directory: "/project" },
      data: type === "form.created" ? { form: { sessionID: "root" } } : { sessionID: "root" },
    })
  })
}

test("background shells do not count as running subagents", async () => {
  const calls = []
  const running = await hasRunningSubagents("root", async (input) => {
    calls.push(input)
    return [{ kind: "shell" }]
  })

  assert.equal(running, false)
  assert.deepEqual(calls, [{ sessionID: "root", descendants: true, status: "running" }])
})

test("running subagents are detected alongside background shells", async () => {
  const running = await hasRunningSubagents("root", async () => [{ kind: "shell" }, { kind: "subagent" }])
  assert.equal(running, true)
})

test("successful execution with running subagents does not focus", async () => {
  const { attend } = createAttention({
    desktop: {
      find: async () => assert.fail("running subagents must not select a client"),
      focus: async () => assert.fail("running subagents must not jump focus"),
      launch: async () => assert.fail("running subagents must not open a terminal"),
    },
    getSession,
    emit: async () => assert.fail("running subagents must not emit focus"),
    hasRunningWork: async () => true,
  })

  await attend({
    type: "session.execution.succeeded",
    location: { directory: "/project" },
    data: { sessionID: "root" },
  })
})

test("successful execution with nothing running focuses the root session", async () => {
  const calls = []
  const { attend } = createAttention({
    desktop: {
      find: async () => {
        calls.push(["find", "/project"])
        return { pid: 42, windowPid: 50 }
      },
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("An available TUI must not launch another terminal"),
    },
    getSession,
    emit: async (type, data) => calls.push([type, data]),
    hasRunningWork: async () => false,
    newRequestID: () => "request",
    claimTimeout: 1,
  })

  await attend({
    type: "session.execution.succeeded",
    location: { directory: "/project" },
    data: { sessionID: "root" },
  })
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["find", "/project"],
    ["focus", { pid: 42, windowPid: 50 }],
    ["focus", { pid: 42, sessionID: "root" }],
  ])
})

test("review root sessions keep focus behavior", async () => {
  const calls = []
  const { attend } = createAttention({
    desktop: {
      find: async () => {
        calls.push(["find", "/project"])
        return { pid: 42, windowPid: 50 }
      },
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("An available TUI must not launch another terminal"),
    },
    getSession: async () => ({ ...sessions.root, agent: "review" }),
    emit: async (type, data) => calls.push([type, data]),
    newRequestID: () => "request",
    claimTimeout: 1,
  })

  await attend({
    type: "permission.asked",
    location: { directory: "/project" },
    data: { sessionID: "root" },
  })
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["find", "/project"],
    ["focus", { pid: 42, windowPid: 50 }],
    ["focus", { pid: 42, sessionID: "root" }],
  ])
})

test("a TUI that has the session open claims focus instead of directory discovery", async () => {
  const calls = []
  const attention = createAttention({
    desktop: {
      byPid: async (pid) => {
        calls.push(["byPid", pid])
        return { pid, windowPid: 60 }
      },
      find: async () => assert.fail("a claimed TUI must replace directory discovery"),
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("a claimed TUI must not launch another terminal"),
    },
    getSession,
    emit: async (type, data) => {
      calls.push([type, data])
      if (type === "locate") queueMicrotask(() => attention.claim({ requestID: data.requestID, pid: 42 }))
    },
    newRequestID: () => "request",
    claimTimeout: 50,
  })

  await attention.attend({
    type: "form.created",
    location: { directory: "/project" },
    data: { form: { sessionID: "root" } },
  })
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["byPid", 42],
    ["focus", { pid: 42, windowPid: 60 }],
    ["focus", { pid: 42, sessionID: "root" }],
  ])
})

test("only the first claim for a request is accepted", async () => {
  const calls = []
  let located
  const locatedPromise = new Promise((resolve) => {
    located = resolve
  })
  const attention = createAttention({
    desktop: {
      byPid: async (pid) => ({ pid, windowPid: pid + 10 }),
      find: async () => assert.fail("a claimed TUI must replace directory discovery"),
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("a claimed TUI must not launch another terminal"),
    },
    getSession,
    emit: async (type, data) => {
      calls.push([type, data])
      if (type === "locate") located()
    },
    newRequestID: () => "request",
    claimTimeout: 50,
  })

  const run = attention.attend({ data: { sessionID: "root" } })
  await locatedPromise
  assert.deepEqual(await attention.claim({ requestID: "request", pid: 42 }), { accepted: true })
  assert.deepEqual(await attention.claim({ requestID: "request", pid: 43 }), { accepted: false })
  await run
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["focus", { pid: 42, windowPid: 52 }],
    ["focus", { pid: 42, sessionID: "root" }],
  ])
})

test("unknown requests and vanished TUIs leave the claim unaccepted", async () => {
  const calls = []
  let located
  const locatedPromise = new Promise((resolve) => {
    located = resolve
  })
  const attention = createAttention({
    desktop: {
      byPid: async () => undefined,
      find: async () => {
        calls.push(["find", "/project"])
        return { pid: 50, windowPid: 70 }
      },
      focus: async (client) => calls.push(["focus", client]),
      launch: async () => assert.fail("An available TUI must not launch another terminal"),
    },
    getSession,
    emit: async (type, data) => {
      calls.push([type, data])
      if (type === "locate") located()
    },
    newRequestID: () => "request",
    claimTimeout: 50,
  })

  const run = attention.attend({ data: { sessionID: "root" } })
  await locatedPromise
  assert.deepEqual(await attention.claim({ requestID: "other", pid: 42 }), { accepted: false })
  assert.deepEqual(await attention.claim({ requestID: "request", pid: 42 }), { accepted: false })
  await run
  assert.deepEqual(calls, [
    ["locate", { requestID: "request", sessionID: "root" }],
    ["find", "/project"],
    ["focus", { pid: 50, windowPid: 70 }],
    ["focus", { pid: 50, sessionID: "root" }],
  ])
})

test("cyclic session ancestry fails instead of looping", async () => {
  const cycle = {
    first: { id: "first", parentID: "second" },
    second: { id: "second", parentID: "first" },
  }
  await assert.rejects(resolveRoot("first", async ({ sessionID }) => cycle[sessionID]), /cycle/)
})
