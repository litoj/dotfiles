import { Plugin } from "@opencode/plugin/tui"

export default Plugin.define({
  id: "terminal-focus.tui",
  setup(context) {
    // The plugin API exposes neither terminal existence nor pane focus, so both are tracked here.
    // Closing the terminal by another binding leaves this state stale until the next press.
    const state = { open: false, focus: "chat" }

    const toggle = () => {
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
      commands: [
        {
          id: "terminal.focus.toggle",
          title: "Toggle terminal focus",
          group: "Terminal",
          bind: "<leader>t",
          palette: true,
          run: toggle,
        },
      ],
    }))
  },
})
