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

export function createCompletionHandler({ session, onCompleted, deferSummary, resumeIdle, source }) {
  return async function complete(sessionID, activeWorkers = 0) {
    await onCompleted(sessionID)
    try {
      await session.switchAgent({ sessionID, agent: "review" })
      if (activeWorkers >= 3) await deferSummary(sessionID)
      else await session.prompt({ sessionID, text: summaryPrompt, metadata: { source } })
    } finally {
      await resumeIdle()
    }
  }
}
