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

export function createAutoScheduler({ client, respond, onError }) {
  // The idling session holds a slot again once it received new work.
  return async function schedule(idleID) {
    for (const session of await listRoots(client)) {
      if (session.agent !== "agentic") continue
      try {
        if ((await respond(session.id, idleID)) && session.id === idleID) idleID = undefined
      } catch (error) {
        onError(session.id, error)
      }
    }
  }
}
