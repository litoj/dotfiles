import { execFile, spawn } from "node:child_process"

function execute(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { encoding: "utf8", timeout: 5000 }, (error, stdout, stderr) => {
      if (error) reject(new Error(stderr.trim() || error.message, { cause: error }))
      else resolve(stdout)
    })
  })
}

function launchTerminal({ directory, sessionID }) {
  return new Promise((resolve, reject) => {
    const executable = `${process.env.HOME}/.local/share/opencode/system-palette/opencode`
    const child = spawn("xterm", ["-D", directory, "-e", executable, "--session", sessionID], {
      cwd: directory,
      detached: true,
      stdio: "ignore",
    })
    child.once("error", reject)
    child.once("spawn", () => {
      child.unref()
      resolve(child.pid)
    })
  })
}

export function parseProcesses(output) {
  const parents = new Map()
  for (const line of output.split("\n")) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s*$/)
    if (match) parents.set(Number(match[1]), Number(match[2]))
  }
  return parents
}

export function parseForegroundPids(output) {
  const pids = []
  for (const line of output.split("\n")) {
    const match = line.match(/^\s*(\d+)\s+\d+\s+(\S+)\s*$/)
    if (match?.[2].includes("+")) pids.push(Number(match[1]))
  }
  return pids
}

export function collectWindowPids(node, pids = new Set()) {
  if (Array.isArray(node)) {
    for (const child of node) collectWindowPids(child, pids)
    return pids
  }
  if (!node || typeof node !== "object") return pids

  if (Number.isInteger(node.pid)) pids.add(node.pid)
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") collectWindowPids(value, pids)
  }
  return pids
}

export function firstWindowAncestor(pid, parents, windowPids) {
  const visited = new Set()
  let current = pid
  while (Number.isInteger(current) && !visited.has(current)) {
    if (windowPids.has(current)) return current
    visited.add(current)
    current = parents.get(current)
  }
}

export function createDesktop({ run = execute, start = launchTerminal, watch = subscribeWindows, launchTimeout = 5000 } = {}) {
  const wake = () => run("swaymsg", ["output * power on"])
  const focusPid = (pid) => run("swaymsg", [`[pid=${pid}] focus`])
  const windowPids = async () => {
    const tree = await run("swaymsg", ["-t", "get_tree"])
    return collectWindowPids(JSON.parse(tree))
  }

  async function candidates() {
    const [clientsOutput, processOutput, pids] = await Promise.all([
      run("ps", ["-C", "opencode", "-o", "pid=,ppid=,stat="]),
      run("ps", ["-eo", "pid=,ppid="]),
      windowPids(),
    ])
    const clientPids = parseForegroundPids(clientsOutput)
    const parents = parseProcesses(processOutput)
    return clientPids.flatMap((pid) => {
      const windowPid = firstWindowAncestor(pid, parents, pids)
      return windowPid === undefined ? [] : [{ pid, windowPid }]
    })
  }

  async function find(directory) {
    const clients = await candidates()
    if (!clients.length) return

    const locations = await run("pwdx", clients.map(({ pid }) => String(pid)))
    const directories = new Map()
    for (const line of locations.split("\n")) {
      const match = line.match(/^(\d+): (.*)$/)
      if (match) directories.set(Number(match[1]), match[2])
    }
    const located = clients.map((client) => ({ ...client, directory: directories.get(client.pid) }))
    return located.find((client) => client.directory === directory) ?? located[0]
  }

  async function byPid(pid) {
    const clients = await candidates()
    return clients.find((client) => client.pid === pid)
  }

  async function focus(client) {
    await wake()
    await focusPid(client.windowPid)
  }

  async function launch(input) {
    await wake()
    const watcher = await watch()
    try {
      const pid = await start(input)
      await waitForWindow(watcher, pid, launchTimeout)
      await focusPid(pid)
      return pid
    } finally {
      watcher.kill()
    }
  }

  return { find, byPid, focus, launch }
}

async function subscribeWindows() {
  const watcher = spawn("swaymsg", ["-t", "subscribe", "-m", '["window"]'], {
    stdio: ["ignore", "pipe", "ignore"],
  })
  return new Promise((resolve, reject) => {
    const failed = (error) => reject(error)
    watcher.once("error", failed)
    watcher.once("spawn", () => {
      watcher.off("error", failed)
      resolve(watcher)
    })
  })
}

function waitForWindow(watcher, pid, timeout) {
  return new Promise((resolve, reject) => {
    let buffered = ""
    const finish = (callback, value) => {
      clearTimeout(timer)
      watcher.stdout.off("data", onData)
      watcher.off("error", onError)
      watcher.off("close", onClose)
      callback(value)
    }
    const onError = (error) => finish(reject, error)
    const onClose = () => finish(reject, new Error("Sway window subscription closed"))
    const onData = (chunk) => {
      buffered += chunk
      let end = buffered.indexOf("\n")
      while (end !== -1) {
        const line = buffered.slice(0, end)
        buffered = buffered.slice(end + 1)
        end = buffered.indexOf("\n")
        if (!line) continue
        try {
          const event = JSON.parse(line)
          if (event.change === "new" && event.container?.pid === pid) return finish(resolve, pid)
        } catch (error) {
          return finish(reject, error)
        }
      }
    }
    const timer = setTimeout(() => finish(reject, new Error(`Timed out waiting for terminal process ${pid}`)), timeout)
    watcher.stdout.on("data", onData)
    watcher.once("error", onError)
    watcher.once("close", onClose)
  })
}
