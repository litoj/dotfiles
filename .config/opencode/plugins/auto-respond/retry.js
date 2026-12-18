const fallbackRetryDelay = 60_000
const retryDuration = /(?:Please try again in|Please wait)\s+(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/i

const isRateLimit = (error) =>
  error.status === 429 ||
  /rate[-_]?limit/i.test(error.type ?? "") ||
  /rate_limit_exceeded/i.test(error.message)

// E-infra reports the key's reset hours ahead, but a parallel slot frees as soon as any request ends.
export function setEInfraRetryDelay(input) {
  if (!input.decision.retry || !isRateLimit(input.error)) return

  // The initial request is attempt 1, so the first retry is attempt 2.
  input.decision = { retry: true, delay: input.attempt === 2 ? 10_000 : 60_000 }
}

export function setTPMRetryDelay(input) {
  const error = input.error
  if (!input.decision.retry || !isRateLimit(error)) return

  const message = [error.message, error.response?.body]
    .filter((part) => typeof part === "string")
    .join("\n")
  if (!/\bTPM\b/i.test(message)) return

  const match = retryDuration.exec(message)
  const amount = match === null ? NaN : Number(match[1])
  const milliseconds = match === null ? NaN : amount * (/^m/i.test(match[2]) ? 1 : 1000)
  input.decision = {
    retry: true,
    delay: Number.isFinite(milliseconds)
      ? Math.ceil(milliseconds / 1000) * 1000
      : fallbackRetryDelay,
  }
}
