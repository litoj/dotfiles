export async function listSessions(client, filters = {}, limit = 100) {
  const sessions = []
  let input = { ...filters, limit }

  for (;;) {
    const page = await client.session.list(input)
    sessions.push(...page.data)
    if (!page.cursor.next) return sessions
    input = { cursor: page.cursor.next, limit }
  }
}
