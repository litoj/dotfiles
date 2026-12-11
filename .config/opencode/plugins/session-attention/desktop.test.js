import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import test from "node:test"
import { collectWindowPids, createDesktop, firstWindowAncestor, parseProcesses } from "./desktop.js"

const tree = (...pids) => JSON.stringify({ nodes: pids.map((pid) => ({ pid, nodes: [] })) })

test("terminal discovery walks from OpenCode to its nearest Sway ancestor", () => {
  const parents = parseProcesses(" 100 50\n 50 1\n 1 0\n")
  const pids = collectWindowPids({ nodes: [{ pid: 50 }, { floating_nodes: [{ pid: 90 }] }] })
  assert.equal(firstWindowAncestor(100, parents, pids), 50)
  assert.equal(firstWindowAncestor(90, parents, new Set()), undefined)
})

test("event-time discovery uses live commands and prefers the matching directory", async () => {
  const calls = []
  const desktop = createDesktop({
    run: async (file, args) => {
      calls.push([file, args])
      if (file === "ps" && args.includes("-C")) return "100 50 Sl+\n200 1 Sl+\n300 250 Sl+\n"
      if (file === "ps") return "100 50\n50 1\n200 1\n300 250\n250 1\n1 0\n"
      if (file === "pwdx") return "100: /other\n300: /project\n"
      if (args[0] === "-t") return tree(50, 250)
      return ""
    },
  })

  const client = await desktop.find("/project")
  assert.deepEqual(client, { pid: 300, windowPid: 250, directory: "/project" })
  assert.deepEqual(await desktop.find("/missing"), { pid: 100, windowPid: 50, directory: "/other" })
  assert.equal(calls.filter(([file, args]) => file === "ps" && args.includes("-C")).length, 2)
  assert.equal(calls.some(([file, args]) => file === "swaymsg" && args[0].endsWith("focus")), false)
})

test("event-time discovery targets the foreground TUI instead of a stopped client", async () => {
  const desktop = createDesktop({
    run: async (file, args) => {
      if (file === "ps" && args.includes("-C")) return "100 50 Tl\n300 250 Sl+\n"
      if (file === "ps") return "100 50\n50 1\n300 250\n250 1\n1 0\n"
      if (file === "pwdx") return "100: /project\n300: /project\n"
      if (args[0] === "-t") return tree(50, 250)
      return ""
    },
  })

  assert.deepEqual(await desktop.find("/project"), { pid: 300, windowPid: 250, directory: "/project" })
})

test("a claiming TUI resolves through its live process to its Sway window", async () => {
  const desktop = createDesktop({
    run: async (file, args) => {
      if (file === "ps" && args.includes("-C")) return "100 50 Sl+\n300 250 Sl+\n"
      if (file === "ps") return "100 50\n50 1\n300 250\n250 1\n1 0\n"
      if (args[0] === "-t") return tree(50, 250)
      return ""
    },
  })

  assert.deepEqual(await desktop.byPid(300), { pid: 300, windowPid: 250 })
  assert.equal(await desktop.byPid(999), undefined)
})

test("existing TUI focus wakes displays and focuses the discovered terminal", async () => {
  const calls = []
  const desktop = createDesktop({
    run: async (file, args) => {
      calls.push([file, args])
      return ""
    },
  })

  await desktop.focus({ pid: 100, windowPid: 50 })
  assert.deepEqual(calls, [
    ["swaymsg", ["output * power on"]],
    ["swaymsg", ["[pid=50] focus"]],
  ])
})

test("closed TUI handling launches and follows the Sway window event", async () => {
  const calls = []
  const watcher = new EventEmitter()
  watcher.stdout = new EventEmitter()
  watcher.kill = () => calls.push(["close watcher"])
  const desktop = createDesktop({
    run: async (file, args) => {
      calls.push([file, args])
      return ""
    },
    watch: async () => {
      calls.push(["watch"])
      return watcher
    },
    start: async (input) => {
      calls.push(["start", input])
      setImmediate(() => watcher.stdout.emit("data", `${JSON.stringify({ change: "new", container: { pid: 70 } })}\n`))
      return 70
    },
  })
  const input = { directory: "/project", sessionID: "root" }

  assert.equal(await desktop.launch(input), 70)
  assert.deepEqual(calls, [
    ["swaymsg", ["output * power on"]],
    ["watch"],
    ["start", input],
    ["swaymsg", ["[pid=70] focus"]],
    ["close watcher"],
  ])
})

test("launch closes its event subscription after a bounded wait", async () => {
  let closed = false
  const watcher = new EventEmitter()
  watcher.stdout = new EventEmitter()
  watcher.kill = () => {
    closed = true
  }
  const desktop = createDesktop({
    run: async () => "",
    watch: async () => watcher,
    start: async () => 70,
    launchTimeout: 10,
  })

  await assert.rejects(desktop.launch({ directory: "/project", sessionID: "root" }), /Timed out/)
  assert.equal(closed, true)
})
