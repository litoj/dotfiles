import {
  isStopAnswer,
  isTerminalFailure,
  latestAssistant,
  latestAssistantText,
  responseFor,
  summaryPrompt,
} from "./rules.js"
import { countWorkers, workerLimit } from "./worker-limit.js"

const metadata = { source: "auto-respond" }

// Both functions resolve true when the session received new work.
// idleID names the session whose idle hook runs, it holds no worker slot until continued.
export function createAutoResponder({ client }) {
  // Resolves undefined while the session runs or has unanswered input.
  async function waitingContext(sessionID, idleID) {
    if (sessionID !== idleID && (await client.session.active())[sessionID]) return undefined
    const messages = await client.session.context({ sessionID })
    return messages.at(-1)?.type === "user" ? undefined : messages
  }

  async function send(sessionID, text, workers) {
    if (workers >= workerLimit) return false
    await client.session.prompt({ sessionID, text, metadata })
    return true
  }

  async function continueAgentic(sessionID, idleID) {
    const messages = await waitingContext(sessionID, idleID)
    // Compaction drops user messages, so an answer marks a started session.
    const assistant = messages && latestAssistant(messages)
    if (!assistant || isTerminalFailure(assistant)) return false

    const answer = latestAssistantText(messages)
    const workers = await countWorkers(client, idleID)
    if (!isStopAnswer(answer)) return send(sessionID, responseFor(answer, workers), workers)

    await client.session.switchAgent({ sessionID, agent: "review" })
    return send(sessionID, summaryPrompt, workers)
  }

  // A review still owes its summary while its last answer is the stop answer.
  async function resumeSummary(sessionID, idleID) {
    const messages = await waitingContext(sessionID, idleID)
    if (!messages || !isStopAnswer(latestAssistantText(messages))) return false
    return send(sessionID, summaryPrompt, await countWorkers(client, idleID))
  }

  return { continueAgentic, resumeSummary }
}
