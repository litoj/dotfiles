import {
  isTerminalFailure,
  isUserWorkAnswer,
  latestAssistant,
  latestAssistantText,
  responseFor,
  summaryPrompt,
} from "./rules.js"
import { countWorkers, workerLimit } from "./worker-limit.js"

const metadata = { source: "auto-respond" }

// Resolves true when the session received new work.
// idleID names the session whose idle hook runs, it holds no worker slot until continued.
export function createAutoResponder({ client }) {
  return async function respond(sessionID, idleID) {
    if (sessionID !== idleID && (await client.session.active())[sessionID]) return false

    const messages = await client.session.context({ sessionID })
    const assistant = latestAssistant(messages)
    if (!assistant || isTerminalFailure(assistant)) return false

    const workers = await countWorkers(client, idleID)
    if (workers >= workerLimit) return false

    const answer = latestAssistantText(messages)
    if (!isUserWorkAnswer(answer)) {
      await client.session.prompt({ sessionID, text: responseFor(answer, workers), metadata })
      return true
    }

    // The session stays agentic until a slot is free, so a review session is never prompted again.
    await client.session.switchAgent({ sessionID, agent: "review" })
    await client.session.prompt({ sessionID, text: summaryPrompt, metadata })
    return true
  }
}
