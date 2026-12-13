const pageSize = 100

async function listRoots(client) {
  const roots = []
  let input = { parentID: null, archived: false, limit: pageSize }

  for (;;) {
    const page = await client.session.list(input)
    roots.push(...page.data)
    if (!page.cursor.next) return roots
    input = { cursor: page.cursor.next, limit: pageSize }
  }
}

export function createAutoScheduler({ client, continueAgentic, resumeSummary, onError }) {
  // Continuations take free slots before summaries.
  const passes = [
    ["agentic", continueAgentic],
    ["review", resumeSummary],
  ]

  // The idling session holds a slot again once it received new work.
  return async function schedule(idleID) {
    const roots = await listRoots(client)

    for (const [agent, handle] of passes) {
      for (const session of roots) {
        if (session.agent !== agent) continue
        try {
          if ((await handle(session.id, idleID)) && session.id === idleID) idleID = undefined
        } catch (error) {
          onError(session.id, error)
        }
      }
    }
  }
}
