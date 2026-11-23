import { Plugin } from "@opencode/plugin/tui"
import { Attention } from "./rpc.js"

const source = "session-attention"

export default Plugin.define({
  id: `${source}.tui`,
  setup(context) {
    const client = () => context.client.rpc(Attention)
    const focus = (event) => {
      if (event.data.pid !== process.pid) return
      const { sessionID } = event.data
      if (!context.ui.tabs.focus(sessionID)) context.ui.router.navigate({ type: "session", sessionID })
    }
    let stopFocus = () => {}
    const subscribe = () => {
      stopFocus()
      stopFocus = client().events.on("focus", focus)
    }
    subscribe()
    const stopConnected = context.data.on("server.connected", subscribe)

    return () => {
      stopConnected()
      stopFocus()
    }
  },
})
