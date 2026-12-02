const stopAnswer = 'ALL_REQUIREMENTS_MET_AND_VERIFIED'
const workerLimit = 3
const continuation = [].join('\n')

export function isStopAnswer(answer) {
	return answer.trim() === stopAnswer
}

export function responseFor(answer, activeWorkers) {
	if (isStopAnswer(answer) || activeWorkers >= workerLimit) return undefined

	return activeWorkers < 3
		? `You are not allowed to stop working just because subagents are running, there is always something you could be doing meanwhile.\nYou have ${3 - activeWorkers - 1} subagent slots available. Keep working from the point in the development iterative cycle where you've previously ended and/or delegate.\nIf you aren't working on an implementation you can donate your slot to a subagent as well`
		: undefined
}

export function latestAssistantText(messages) {
	const assistant = messages.findLast((message) => message.type === 'assistant')
	if (!assistant) return ''

	return assistant.content
		.filter((part) => part.type === 'text')
		.map((part) => part.text)
		.join('\n')
		.trim()
}
