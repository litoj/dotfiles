import { workerLimit } from "./worker-limit.js"

const stopAnswer = "ALL_REQUIREMENTS_MET_AND_VERIFIED"
const noResponseAnswer = /^no response requested[.!]*$/i
const noResponsePrompt = [
  'Your last answer was only "No response requested". That is not progress and you must never repeat it.',
  "Continue the current task and produce output you can verify in the environment you control.",
  "If an obstacle is outside your control, research it or record it as a user task and continue.",
  "The closing review reports every skipped task, so do not dwell on them.",
  "When no actionable task remains, reply ALL_REQUIREMENTS_MET_AND_VERIFIED.",
].join("\n")

const agentWorkAnswer = "AGENT_WORK_REMAINS"
const userWorkAnswer = "ONLY_USER_WORK_REMAINS"
const checkPrompt = [
  "AUTO-RESPOND: you declared every requirement met and verified.",
  "List everything still needed, including work only the user can do.",
  "State whether any of it can be done without the user.",
  `End your answer with ${agentWorkAnswer} if it can, otherwise with ${userWorkAnswer}.`,
].join("\n")
const unfinishedPrompt = [
  "Stop claiming everything is done while work you can do remains.",
  "Finish that work now.",
  "Review your results against every requirement before you declare everything done again.",
].join("\n")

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

// The check answer may quote other markers, so only its ending counts.
export function isUserWorkAnswer(answer) {
  return answer.endsWith(userWorkAnswer)
}

export function isTerminalFailure(message) {
  return message?.finish === "error" && message.error?.type !== "aborted"
}

// The continued session takes one of the free slots itself.
export function responseFor(answer, workers) {
  if (answer.endsWith(agentWorkAnswer)) return unfinishedPrompt
  if (answer.includes(stopAnswer)) return checkPrompt
  if (noResponseAnswer.test(answer)) return noResponsePrompt
  return `You are not allowed to stop working just because subagents are running, there is always something you could be doing meanwhile.\nYou have ${workerLimit - workers - 1} subagent slots available. Keep working from the point in the development iterative cycle where you've previously ended and/or delegate.\nIf you aren't working on an implementation you can donate your slot to a subagent as well\nNever repeat your last answer or wait for input. If work stalls, research the blocker or record it as a user task and continue.`
}

export function latestAssistant(messages) {
  return messages.findLast((message) => message.type === "assistant")
}

export function latestAssistantText(messages) {
  const assistant = latestAssistant(messages)
  if (!assistant) return ""

  return assistant.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim()
}
