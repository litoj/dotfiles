import assert from "node:assert/strict"
import test from "node:test"
import { setEInfraRetryDelay, setTPMRetryDelay } from "./retry.js"

const retryInput = ({
  attempt = 2,
  status = 429,
  includeStatus = true,
  type = status === 429 ? "provider.rate-limit" : "provider.internal",
  message = "Rate limit reached on tokens per min (TPM). Please try again in 6.941s.",
  body,
  decision = { retry: true, delay: 1000 },
} = {}) => ({
  attempt,
  decision,
  error: {
    type,
    ...(includeStatus ? { status } : {}),
    message,
    response: body === undefined ? undefined : { body },
  },
})

test("uses the provider's exact TPM retry duration", () => {
  const input = retryInput()

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 7000 })
})

test("uses millisecond waits from TPM error messages", () => {
  const input = retryInput({ message: "Rate limit reached for TPM. Please wait 600ms." })

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 1000 })
})

test("rounds fractional-second waits up to a whole second", () => {
  const input = retryInput({ message: "Rate limit reached for TPM. Please wait 60.1s." })

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 61_000 })
})

test("detects TPM in the provider response body", () => {
  const input = retryInput({
    message: "Rate limit exceeded",
    body: "tokens per min (TPM). Please try again in 2.5 seconds.",
  })

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 3000 })
})

test("recognizes a structured provider rate limit without an HTTP status", () => {
  const input = retryInput({ includeStatus: false })

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 7000 })
})

test("uses a 60-second delay when a TPM response gives no duration", () => {
  const input = retryInput({ message: "Rate limit reached for TPM." })

  setTPMRetryDelay(input)

  assert.deepEqual(input.decision, { retry: true, delay: 60_000 })
})

test("leaves non-429 and non-TPM retry decisions unchanged", () => {
  const inputs = [
    retryInput({ status: 500 }),
    retryInput({ message: "Requests per min (RPM) limit reached." }),
  ]

  for (const input of inputs) {
    const decision = input.decision
    setTPMRetryDelay(input)
    assert.equal(input.decision, decision)
  }
})

test("does not re-enable a retry that the runtime has disallowed", () => {
  for (const setDelay of [setTPMRetryDelay, setEInfraRetryDelay]) {
    const decision = { retry: false }
    const input = retryInput({ decision })

    setDelay(input)

    assert.equal(input.decision, decision)
  }
})

test("replaces the e-infra reset time with 10 seconds, then one minute", () => {
  const delays = [2, 3, 4, 11].map((attempt) => {
    const input = retryInput({
      attempt,
      message: "Limit type: max_parallel_requests. Current limit: 4, Remaining: 0.",
      decision: { retry: true, delay: 900_000 },
    })
    setEInfraRetryDelay(input)
    return input.decision
  })

  assert.deepEqual(delays, [
    { retry: true, delay: 10_000 },
    { retry: true, delay: 60_000 },
    { retry: true, delay: 60_000 },
    { retry: true, delay: 60_000 },
  ])
})

test("leaves e-infra errors other than rate limits unchanged", () => {
  const input = retryInput({ status: 500 })
  const decision = input.decision

  setEInfraRetryDelay(input)

  assert.equal(input.decision, decision)
})
