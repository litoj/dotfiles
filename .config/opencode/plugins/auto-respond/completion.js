import { isStopAnswer, latestAssistantText } from "./rules.js"
import { readWorkerState, workerLimit } from "./worker-limit.js"

export const summaryPrompt = [
  "AUTO-RESPOND: provide the final project-state handoff.",
  "Use the headings Current state, Verification, Major hurdles, Documentation and Still needed.",
  "Describe achieved outcomes and capabilities that are true now.",
  "State what is verified and name every unverified acceptance condition.",
  "Explain major hurdles, their resolution status and remaining effects.",
  "Assess whether project documentation matches current behavior and identify missing or stale guidance.",
  "List every known remaining issue and all work still needed under Still needed, ordered by importance.",
  "Do not narrate implementation work, diffs or commits.",
].join("\n")

// A review session still owes its summary while its last answer is the stop answer.
export function needsSummary(messages) {
  const user = messages.findLast((message) => message.type === "user")
  const asked = user?.content.some((part) => part.type === "text" && part.text === summaryPrompt)
  return !asked && isStopAnswer(latestAssistantText(messages))
}

// Both functions resolve true when the session received new work.
export function createCompletionHandler({ client, source }) {
  const summarize = (sessionID) =>
    client.session.prompt({ sessionID, text: summaryPrompt, metadata: { source } })

  async function complete(sessionID, activeWorkers) {
    await client.session.switchAgent({ sessionID, agent: "review" })
    if (activeWorkers >= workerLimit) return false
    await summarize(sessionID)
    return true
  }

  async function resumeSummary(sessionID, idleID) {
    if (sessionID !== idleID && (await client.session.active())[sessionID]) return false
    if ((await readWorkerState(client, idleID)).count >= workerLimit) return false
    if (!needsSummary(await client.session.context({ sessionID }))) return false
    await summarize(sessionID)
    return true
  }

  return { complete, resumeSummary }
}
