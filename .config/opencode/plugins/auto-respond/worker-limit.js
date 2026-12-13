export const workerLimit = 3

// The idle hook runs while the finishing session is still listed as active.
export async function countWorkers(client, idleID) {
  const [active, jobs] = await Promise.all([
    client.session.active(),
    client.experimental.job.list({ kind: "subagent", status: "running" }),
  ])
  const subagentIDs = new Set(jobs.map((job) => job.childSessionID))
  const workers = new Set([...Object.keys(active), ...subagentIDs])
  workers.delete(idleID)
  return workers.size
}

export function createWorkerLimit({ client, interrupt }) {
  return async function enforce(event) {
    if (event.tool !== "subagent" || event.status !== "completed") return
    if ((await countWorkers(client)) <= workerLimit) return

    await interrupt({ sessionID: event.sessionID, resume: false })
  }
}
