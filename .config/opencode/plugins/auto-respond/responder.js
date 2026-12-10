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
  isEnabled,
  onStop = async () => {},
  promptMetadata = { source: "auto-respond" },
}) {
  const pending = new Set()

  return async function respond(sessionID, directory) {
    if (!isEnabled(sessionID) || pending.has(sessionID)) return

    pending.add(sessionID)
    try {
      const session = await client.session.get({ sessionID })
      if (session.parentID || session.agent !== agent) return
      if (directory && session.location.directory !== directory) return
      if ((await client.session.active())[sessionID]) return

      const messages = await client.session.context({ sessionID })
      if (!messages.some((message) => message.type === "user")) return
      const last = messages[messages.length - 1]
      if (last && last.type === "user") return
      if (isTerminalFailure(latestAssistant(messages))) return

      const answer = latestAssistantText(messages)
      const { count } = await readWorkerState(client)
      if (isStopAnswer(answer)) {
        await onStop(sessionID, count)
        return
      }

      const prompt = responseFor(answer, count)
      if (!prompt || !isEnabled(sessionID)) return

      await client.session.prompt({ sessionID, text: prompt, metadata: promptMetadata })
    } finally {
      pending.delete(sessionID)
    }
  }
}
