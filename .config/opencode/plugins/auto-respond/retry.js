const retryDelay = 55_000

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

  input.decision = { retry: true, delay: retryDelay }
}
