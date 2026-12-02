import { listSessions } from "./sessions.js"

export function createAutoScheduler({
  client,
  directory,
  agent = "agentic",
  respond,
  onError,
  resumeSummaries = async () => {},
}) {
  return async function schedule() {
    const sessions = await listSessions(client, {
      directory,
      parentID: null,
      archived: false,
    })

    for (const session of sessions) {
      if (session.agent !== agent) continue
      try {
        await respond(session.id, directory)
      } catch (error) {
        await onError?.(session.id, error)
      }
    }

    await resumeSummaries()
  }
}

export async function watchAutoSessions({ events, signal, run, onError }) {
  try {
    for await (const event of events) {
      if (event.type === "session.execution.succeeded") await run()
    }
  } catch (error) {
    if (!signal.aborted) onError?.(error)
  }
}
