import { execFile } from "node:child_process"
import { readFileSync } from "node:fs"
import { Plugin } from "@opencode/plugin/tui"
import { Attention } from "../session-attention/rpc.js"

const source = "neovim-focus"
const script = readFileSync(new URL("./focus.lua", import.meta.url), "utf8")
// A single-quoted Vim string escapes a quote by doubling it.
const expression = `luaeval('${script.replaceAll("'", "''")}', ${process.pid})`

export default Plugin.define({
  id: `${source}.tui`,
  setup(context) {
    // Neovim exports its RPC socket to every job started in a terminal buffer.
    const server = process.env.NVIM
    if (!server) return

    const focus = (event) => {
      if (event.data.pid !== process.pid) return
      execFile("nvim", ["--server", server, "--remote-expr", expression], { timeout: 5000 }, (error) => {
        if (error) console.error(`[${source}]`, error)
      })
    }
    let stopFocus = () => {}
    const subscribe = () => {
      stopFocus()
      stopFocus = context.client.rpc(Attention).events.on("focus", focus)
    }
    subscribe()
    const stopConnected = context.data.on("server.connected", subscribe)

    return () => {
      stopConnected()
      stopFocus()
    }
  },
})
