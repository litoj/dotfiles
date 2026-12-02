export const watchedEvents = ["session.execution.succeeded", "form.created", "permission.asked"]

export async function resolveRoot(sessionID, getSession) {
  const visited = new Set()
  let session = await getSession({ sessionID })
  while (!visited.has(session.id)) {
    visited.add(session.id)
    if (!session.parentID) return session
    session = await getSession({ sessionID: session.parentID })
  }
  throw new Error(`Session ancestry contains a cycle at ${session.id}`)
}

export async function hasRunningSubagents(sessionID, listJobs) {
  const jobs = await listJobs({ sessionID, descendants: true, status: "running" })
  return jobs.some((job) => job.kind === "subagent")
}

export function createAttention({ desktop, getSession, emit, hasRunningWork }) {
  return async function attend(event) {
    const sessionID = event.data.sessionID ?? event.data.form?.sessionID
    if (!sessionID) return

    const current = await getSession({ sessionID })
    if (current.parentID) return

    const root = await resolveRoot(sessionID, getSession)
    if (root.agent === "agentic") return
    // A succeeded execution can still leave subagent jobs running, so wait for a quiet session.
    if (event.type === "session.execution.succeeded" && (await hasRunningWork(root.id))) return
    const directory = event.location?.directory ?? root.location.directory
    const client = await desktop.find(directory)
    if (!client) {
      await desktop.launch({ directory: root.location.directory, sessionID: root.id })
      return
    }

    await Promise.all([
      desktop.focus(client),
      emit("focus", { pid: client.pid, sessionID: root.id }),
    ])
  }
}
