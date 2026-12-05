
import { Plugin } from "@opencode/plugin/tui"

export default Plugin.define({
  id: "terminal-focus.tui",

  setup(context) {
    const { renderer, keymap } = context

    const inSession = () =>
      context.ui.router.current()?.type === "session"

    const terminalFocused = () => {
      const focused = renderer.currentFocusedRenderable

      return (
        typeof focused?.encodeKey === "function" &&
        typeof focused?.screen === "function"
      )
    }

    const terminalCommand = () =>
      keymap.commands().find(
        command => command.id === "terminal.toggle"
      )

    const toggle = () => {
      if (!inSession()) return

      const native = terminalCommand()
      if (!native) return

      const open = native.title?.startsWith("Hide")

      if (!open) {
        keymap.dispatch("terminal.toggle")
      } else if (terminalFocused()) {
        keymap.dispatch("pane.focus.left")
      } else {
        keymap.dispatch("pane.focus.right")
      }
    }

    // Normal OpenCode keymap.
    keymap.layer(() => ({
      mode: "global",
      priority: 100,
      commands: [
        {
          id: "terminal.focus.toggle",
          title: "Toggle terminal focus",
          group: "Terminal",
          bind: "ctrl+t",
          palette: true,
          enabled: inSession,
          run: toggle,
        },
      ],
    }))

    // Intercept Ctrl+T before the embedded terminal
    // forwards it to the shell.
    const onKey = event => {
      if (!inSession() || !terminalFocused()) return

      if (
        event.name !== "t" ||
        !event.ctrl ||
        event.shift ||
        event.meta ||
        event.super
      ) return

      event.preventDefault()
      event.stopPropagation()

      keymap.dispatch("pane.focus.left")
    }

    renderer.keyInput.prependListener("keypress", onKey)

    // Remove the listener when the plugin unloads.
    return () => {
      renderer.keyInput.off("keypress", onKey)
    }
  },
})
