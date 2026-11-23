import { Plugin } from "@opencode/plugin/tui"
import { CliRenderEvents, RGBA } from "@opentui/core"
import { preserveTerminalCursor } from "./cursor.js"

export default Plugin.define({
  id: "terminal-cursor",
  setup(context) {
    return preserveTerminalCursor(context.renderer, { CliRenderEvents, RGBA })
  },
})
