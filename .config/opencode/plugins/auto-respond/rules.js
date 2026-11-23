const stopAnswer = "ALL_REQUIREMENTS_MET_AND_VERIFIED"
const workerLimit = 3
const continuation = [
  "Have you followed the process to the point? If so, then continue, if not, remember the process is:",
  "0. Determine at what point in the grand plan have you ended",
  "1. Review the relevant code in detail - you may use subagents, but you must personally verify and review yourself as well to ensure that everything is to spec as it should be (not just generally correct)",
  "2. Make a plan out of all the issues that have been found (YOU create the plan)",
  "3. Only then you may execute the plan, and you will do so without any deviation. Delegate tasks with precise instructions and with absolute ban on doing work outside the plan. Any and all issues that the agent would consider changing the plan for must be reported and not acted on. The next cycle will assess and plan for the discovered issues. No deviation from the plan at this stage!",
  "4. Gather a list of all the issues that occurred during implementation. Reconsider if anything truly conflicts with the user requirements, minimize the offense and clearly record it for later reinvestigation with the user.",
  "5. Start again from point 1 - Review.",
  "6. Only if the review came back clean from all points of view you may mark the task in the grand plan as completed and only then you may move on to the next task",
  "Remember, subagents are good for independent review, but they are terrible at detecting requirement breaches because they lack the context, so you must review as well and only you can plan. They can implement, but only if you provide clear boundaries for their work, requirements and goals",
  `Reply with exactly ${stopAnswer} only when every requirement is met and you see no further ways to improve on the current implementation.`,
].join("\n")

export const policy = {
  stopAnswer,
  responses: {
    0: `After this continuation starts, 2 subagent slots remain available.\n${continuation}`,
    1: `After this continuation starts, 1 subagent slot remains available.\n${continuation}`,
    2: `This continuation uses the last worker slot. Do not dispatch subagents.\n${continuation}`,
    other: undefined,
  },
}

export function isStopAnswer(answer, settings = policy) {
  return answer.trim() === settings.stopAnswer
}

export function responseFor(answer, activeWorkers, settings = policy) {
  if (isStopAnswer(answer, settings) || activeWorkers >= workerLimit) return undefined

  const response = settings.responses[activeWorkers] ?? settings.responses.other
  const freeSlots = Math.max(0, workerLimit - activeWorkers - 1)
  return response?.replaceAll("{count}", String(freeSlots))
}

export function latestAssistantText(messages) {
  const assistant = messages.findLast((message) => message.type === "assistant")
  if (!assistant) return ""

  return assistant.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim()
}
