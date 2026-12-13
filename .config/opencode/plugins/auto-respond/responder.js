import {
  isStopAnswer,
  isTerminalFailure,
  latestAssistant,
  latestAssistantText,
  responseFor,
} from "./rules.js"
import { readWorkerState } from "./worker-limit.js"

export function createAutoResponder({
  client,
  agent = "agentic",
  onStop = async () => false,
  promptMetadata = { source: "auto-respond" },
}) {
  const pending = new Set()

  // Resolves true when the session received new work.
  return async function respond(sessionID, idleID) {
    if (pending.has(sessionID)) return false

    pending.add(sessionID)
    try {
      const session = await client.session.get({ sessionID })
      if (session.parentID || session.agent !== agent) return false
      if (sessionID !== idleID && (await client.session.active())[sessionID]) return false

      const messages = await client.session.context({ sessionID })
      // Compaction drops user messages, so an answer marks a started session.
      const assistant = latestAssistant(messages)
      if (!assistant) return false
      const last = messages[messages.length - 1]
      if (last.type === "user") return false
      if (isTerminalFailure(assistant)) return false

      const answer = latestAssistantText(messages)
      const { count } = await readWorkerState(client, idleID)
      if (isStopAnswer(answer)) return (await onStop(sessionID, count)) === true

      const prompt = responseFor(answer, count)
      if (!prompt) return false

      await client.session.prompt({ sessionID, text: prompt, metadata: promptMetadata })
      return true
    } finally {
      pending.delete(sessionID)
    }
  }
}
