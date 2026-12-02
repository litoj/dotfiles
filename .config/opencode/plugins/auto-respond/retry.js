const fallbackRetryDelay = 60_000
const retryDuration = /(?:Please try again in|Please wait)\s+(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?)\b/i

export function setTPMRetryDelay(input) {
  const error = input.error
  const isRateLimit =
    error.status === 429 ||
    /rate[-_]?limit/i.test(error.type ?? "") ||
    /rate_limit_exceeded/i.test(error.message)
  if (!input.decision.retry || !isRateLimit) return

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
