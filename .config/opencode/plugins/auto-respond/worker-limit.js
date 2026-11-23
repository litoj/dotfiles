export async function readWorkerState(client) {
  const [active, jobs] = await Promise.all([
    client.session.active(),
    client.experimental.job.list({ kind: "subagent", status: "running" }),
  ])
  const subagentIDs = new Set(jobs.map((job) => job.childSessionID))
  const workers = new Set([...Object.keys(active), ...subagentIDs])
  return { count: workers.size }
}

export function createWorkerLimit({ client, interrupt, limit = 3 }) {
  return async function enforce(event) {
    if (event.tool !== "subagent" || event.status !== "completed") return

    const workers = await readWorkerState(client)
    if (workers.count <= limit) return

    await interrupt({ sessionID: event.sessionID, resume: false })
  }
}
