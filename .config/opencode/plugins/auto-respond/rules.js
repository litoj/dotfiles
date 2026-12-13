import { workerLimit } from './worker-limit.js'

const stopAnswer = 'ALL_REQUIREMENTS_MET_AND_VERIFIED'
const noResponseAnswer = /^no response requested[.!]*$/i
const noResponsePrompt = [
	'Your last answer was only "No response requested". That is not progress and you must never repeat it.',
	'Continue the current task and produce output you can verify in the environment you control.',
	'If an obstacle is outside your control, research it or record it as a user task and continue.',
	'The closing review reports every skipped task, so do not dwell on them.',
	'When no actionable task remains, reply ALL_REQUIREMENTS_MET_AND_VERIFIED.',
].join('\n')

export function isStopAnswer(answer) {
	return answer.includes(stopAnswer)
}

export function isNoResponseAnswer(answer) {
	return noResponseAnswer.test(answer.trim())
}

export function isTerminalFailure(message) {
	return message?.finish === 'error' && message.error?.type !== 'aborted'
}

export function responseFor(answer, activeWorkers) {
	if (isStopAnswer(answer) || activeWorkers >= workerLimit) return undefined
	if (isNoResponseAnswer(answer)) return noResponsePrompt

	return activeWorkers < 3
		? `You are not allowed to stop working just because subagents are running, there is always something you could be doing meanwhile.\nYou have ${3 - activeWorkers - 1} subagent slots available. Keep working from the point in the development iterative cycle where you've previously ended and/or delegate.\nIf you aren't working on an implementation you can donate your slot to a subagent as well\nNever repeat your last answer or wait for input. If work stalls, research the blocker or record it as a user task and continue.`
		: undefined
}

export function latestAssistant(messages) {
	return messages.findLast((message) => message.type === 'assistant')
}

export function latestAssistantText(messages) {
	const assistant = latestAssistant(messages)
	if (!assistant) return ''

	return assistant.content
		.filter((part) => part.type === 'text')
		.map((part) => part.text)
		.join('\n')
		.trim()
}
