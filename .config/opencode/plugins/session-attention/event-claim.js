import { createHash } from "node:crypto"
import { mkdir, readdir, rmdir, stat } from "node:fs/promises"
import { join } from "node:path"

const defaultDirectory = "/tmp/opencode/session-attention-claims"
const maxAge = 24 * 60 * 60 * 1000

export async function pruneClaims(directory, now = Date.now()) {
  let entries
  try {
    entries = await readdir(directory)
  } catch (error) {
    if (error.code === "ENOENT") return
    throw error
  }

  await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry)
    try {
      const info = await stat(path)
      if (now - info.mtimeMs > maxAge) await rmdir(path)
    } catch (error) {
      if (error.code !== "ENOENT") throw error
    }
  }))
}

export function createEventClaim({ directory = defaultDirectory, now = Date.now } = {}) {
  void pruneClaims(directory, now()).catch((error) => console.error("[session-attention] claim cleanup:", error))

  return async function claim(event) {
    const key = createHash("sha256").update(`${event.type}:${event.id}`).digest("hex")
    await mkdir(directory, { recursive: true })
    try {
      await mkdir(join(directory, key))
      return true
    } catch (error) {
      if (error.code === "EEXIST") return false
      throw error
    }
  }
}
