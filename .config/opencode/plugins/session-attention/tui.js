import { Plugin } from "@opencode/plugin/tui"
import { Attention } from "./rpc.js"

const source = "session-attention"

export default Plugin.define({
  id: `${source}.tui`,
  setup(context) {
    const client = () => context.client.rpc(Attention)
    const hasSession = (sessionID) => {
      if (context.ui.tabs.enabled()) {
        return context.ui.tabs.list().some((tab) => tab.sessionID === sessionID)
      }
      const route = context.ui.router.current()
      return route?.type === "session" && context.data.session.root(route.sessionID) === sessionID
    }
    const focus = (event) => {
      if (event.data.pid !== process.pid) return
      const { sessionID } = event.data
      if (!context.ui.tabs.focus(sessionID)) context.ui.router.navigate({ type: "session", sessionID })
    }
    const locate = (event) => {
      const { requestID, sessionID } = event.data
      if (!hasSession(sessionID)) return
      const options = event.location ? { location: { directory: event.location.directory } } : undefined
      void client()
        .claim({ requestID, pid: process.pid }, options)
        .catch((error) => console.error(`[${source}] claim:`, error))
    }
    let stopFocus = () => {}
    let stopLocate = () => {}
    const subscribe = () => {
      stopFocus()
      stopLocate()
      const attention = client()
      stopFocus = attention.events.on("focus", focus)
      stopLocate = attention.events.on("locate", locate)
    }
    subscribe()
    const stopConnected = context.data.on("server.connected", subscribe)

    return () => {
      stopConnected()
      stopFocus()
      stopLocate()
    }
  },
})
