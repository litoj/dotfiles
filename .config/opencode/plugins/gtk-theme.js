import { Plugin } from "@opencode/plugin"
import { readFileSync, writeFileSync } from "fs"
import { spawn } from "child_process"
import { homedir } from "os"
import { join } from "path"

const CLI_JSON = join(homedir(), ".config/opencode/cli.json")

function setSystemMode(refresh = false) {
  const raw = readFileSync(CLI_JSON, "utf8")
  const updated = raw.replace(/"mode":\s*"[^"]+"/, '"mode": "system"')
  if (updated !== raw || refresh) writeFileSync(CLI_JSON, updated, "utf8")
}

export default Plugin.define({
  id: "gtk-theme",
  setup() {
    setSystemMode()

    const proc = spawn("gsettings", ["monitor", "org.gnome.desktop.interface", "color-scheme"], {
      stdio: ["ignore", "pipe", "inherit"],
    })
    proc.stdout.setEncoding("utf8")
    let buffer = ""
    proc.stdout.on("data", (data) => {
      buffer += data
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        if (line.match(/color-scheme:\s*'[^']+'/)) setSystemMode(true)
      }
    })
    proc.on("error", (error) => console.error("[gtk-theme]", error))

    return () => proc.kill()
  },
})
