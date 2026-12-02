import { Plugin } from "@opencode/plugin"
import { readFileSync, writeFileSync } from "fs"
import { spawn, spawnSync } from "child_process"
import { homedir } from "os"
import { join } from "path"

const CLI_JSON = join(homedir(), ".config/opencode/cli.json")

function applyScheme(text) {
  const match = text.match(/'([^']+)'/)
  if (!match) return
  const value = match[1]
  const mode = value.includes("dark") ? "dark" : value.includes("light") ? "light" : null
  if (!mode) return
  const raw = readFileSync(CLI_JSON, "utf8")
  const updated = raw.replace(/"mode":\s*"[^"]+"/, `"mode": "${mode}"`)
  if (updated !== raw) writeFileSync(CLI_JSON, updated, "utf8")
}

export default Plugin.define({
  id: "gtk-theme",
  setup() {
    const current = spawnSync("gsettings", ["get", "org.gnome.desktop.interface", "color-scheme"], {
      encoding: "utf8",
    })
    if (current.stdout) applyScheme(current.stdout)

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
        const match = line.match(/color-scheme:\s*'([^']+)'/)
        if (match) applyScheme(match[0])
      }
    })
    proc.on("error", (error) => console.error("[gtk-theme]", error))

    return () => proc.kill()
  },
})
