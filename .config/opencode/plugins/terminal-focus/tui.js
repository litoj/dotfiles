import { Plugin } from "@opencode/plugin/tui"

export default Plugin.define({
  id: "terminal-focus.tui",
  setup(context) {
    // The plugin API exposes neither terminal existence nor pane focus, so both are tracked here.
    const stateBySession = new Map()

    const toggle = () => {
      const sessionID = context.ui.router.current()?.sessionID
      if (!sessionID) return

      let state = stateBySession.get(sessionID)
      if (!state) {
        state = { open: false, focus: "chat" }
        stateBySession.set(sessionID, state)
      }

      if (!state.open) {
        context.keymap.dispatch("terminal.toggle")
        state.open = true
        state.focus = "terminal"
      } else if (state.focus === "terminal") {
        context.keymap.dispatch("pane.focus.left")
        state.focus = "chat"
      } else {
        context.keymap.dispatch("pane.focus.right")
        state.focus = "terminal"
      }
    }

    context.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "terminal.focus.toggle",
          title: "Toggle terminal focus",
          group: "Terminal",
          bind: "ctrl+t",
          palette: true,
          run: toggle,
        },
      ],
    }))
  },
})
