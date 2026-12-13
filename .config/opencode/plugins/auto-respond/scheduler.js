import { listSessions } from "./sessions.js"

// Each agent maps to the handler that may give its root sessions new work.
// Handlers run in key order so continuations take free slots before summaries.
export function createAutoScheduler({ client, handlers, onError }) {
  // idleID names the session whose idle hook runs, it holds no worker slot until continued.
  return async function schedule(idleID) {
    const sessions = await listSessions(client, { parentID: null, archived: false })

    for (const [agent, handle] of Object.entries(handlers)) {
      for (const session of sessions) {
        if (session.agent !== agent) continue
        try {
          if (await handle(session.id, idleID) && session.id === idleID) idleID = undefined
        } catch (error) {
          await onError?.(session.id, error)
        }
      }
    }
  }
}
