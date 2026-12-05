import { spawn } from "node:child_process"
import { createConnection } from "node:net"
import { setTimeout as sleep } from "node:timers/promises"

const HOST = "127.0.0.1"
const PORT = 43117
const BINARY = "llmtrim"

let child
let startup
let users = 0

function isListening() {
  return new Promise((resolve) => {
    const socket = createConnection({
      host: HOST,
      port: PORT,
    })

    const finish = (ready) => {
      socket.destroy()
      resolve(ready)
    }

    socket.setTimeout(250)
    socket.once("connect", () => finish(true))
    socket.once("error", () => finish(false))
    socket.once("timeout", () => finish(false))
  })
}

async function startProxy() {
  if (await isListening()) return

  const env = { ...process.env }

  // Prevent llmtrim from proxying its own traffic.
  for (const key of Object.keys(env)) {
    if (
      /^(http|https|all)_proxy$/i.test(key) &&
      env[key]?.includes(`:${PORT}`)
    ) {
      delete env[key]
    }
  }

  child = spawn(BINARY, ["serve"], {
    env: {
      ...env,
      LLMTRIM_BIND: HOST,
    },
    stdio: ["ignore", "ignore", "pipe"],
  })

  let spawnError
  let stderr = ""

  child.on("error", (error) => {
    spawnError = error
  })

  child.stderr?.on("data", (data) => {
    stderr += data.toString()
    stderr = stderr.slice(-4096)
  })

  for (let i = 0; i < 100; i++) {
    if (spawnError) throw spawnError

    if (child.exitCode !== null) {
      throw new Error(
        `llmtrim exited (${child.exitCode}): ${stderr}`
      )
    }

    if (await isListening()) return

    await sleep(100)
  }

  child.kill("SIGTERM")
  throw new Error(`llmtrim startup timeout: ${stderr}`)
}

export default {
  id: "llmtrim-autostart",

  async setup() {
    users++

    try {
      startup ??= startProxy()
      await startup
    } catch (error) {
      users--
      startup = undefined
      child?.kill("SIGTERM")
      child = undefined

      console.error("[llmtrim]", error)
      throw error
    }

    return () => {
      users--

      if (users === 0) {
        child?.kill("SIGTERM")
        child = undefined
        startup = undefined
      }
    }
  },
}
