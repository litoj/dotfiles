import { OpenCode } from "@opencode/client"
import { Service } from "@opencode/client/service"
import { Plugin } from "@opencode/plugin"
import { createCompletionHandler, summaryPrompt } from "./completion.js"
import { createAutoResponder } from "./responder.js"
import { setTPMRetryDelay } from "./retry.js"
import { createAutoScheduler, watchAutoSessions } from "./scheduler.js"
import { createWorkerLimit, readWorkerState } from "./worker-limit.js"

const agent = "agentic"
const source = "auto-respond"
const completionKey = (sessionID) => `completed/${sessionID}`
const summaryKey = (sessionID) => `summary/${sessionID}`

export default Plugin.define({
  id: source,
  async setup(ctx) {
    const endpoint = await Service.discover({ version: ctx.app.version })
    if (!endpoint) throw new Error("Auto-respond requires the shared OpenCode service")

    const client = OpenCode.make({ baseUrl: endpoint.url, headers: Service.headers(endpoint) })
    const loadIDs = async (prefix) => {
      const ids = new Set()
      let after
      do {
        const page = await ctx.storage.scan({ prefix, after, limit: 100 })
        for (const entry of page.entries) {
          if (entry.value === true) ids.add(entry.key.slice(prefix.length))
        }
        after = page.next
      } while (after)
      return ids
    }
    const [completed, deferredSummaries] = await Promise.all([
      loadIDs("completed/"), loadIDs("summary/"),
    ])

    await ctx.session.hook("prompt", async (event) => {
      if (event.metadata?.source === source) return
      completed.delete(event.sessionID)
      deferredSummaries.delete(event.sessionID)
      await Promise.all([
        ctx.storage.remove(completionKey(event.sessionID)),
        ctx.storage.remove(summaryKey(event.sessionID)),
      ])
    })
    await ctx.session.hook("retry", setTPMRetryDelay)
    await ctx.tool.hook(
      "execute.after",
      createWorkerLimit({ client, interrupt: (input) => ctx.session.interrupt(input) }),
    )

    // Forbid the question tool while a session runs the auto agent. The AI must not stop
    // and wait for more input; it keeps questions as text to ask the user later.
    await ctx.tool.hook("execute.before", (event) => {
      if (event.tool === "question" && event.agent === agent) {
        throw new Error("Auto mode does not allow questions.")
      }
    })

    const complete = createCompletionHandler({
      session: ctx.session,
      onCompleted: async (sessionID) => {
        completed.add(sessionID)
        await ctx.storage.set(completionKey(sessionID), true)
      },
      deferSummary: async (sessionID) => {
        deferredSummaries.add(sessionID)
        await ctx.storage.set(summaryKey(sessionID), true)
      },
      resumeIdle: () => resumeSummaries(),
      source,
    })
    const respond = createAutoResponder({
      client,
      agent,
      isEnabled: (sessionID) => !completed.has(sessionID),
      onStop: complete,
      promptMetadata: { source },
    })
    const schedule = createAutoScheduler({
      client,
      directory: ctx.location.directory,
      agent,
      respond,
      resumeSummaries,
      onError: (sessionID, error) => console.error(`[${source}] ${sessionID}:`, error),
    })
    const run = () => schedule().catch((error) => console.error(`[${source}] scheduler:`, error))
    async function resumeSummaries() {
      const workers = await readWorkerState(client)
      if (workers.count >= 3) return true
      if (deferredSummaries.size === 0) return false

      const sessionID = deferredSummaries.values().next().value
      await ctx.session.prompt({ sessionID, text: summaryPrompt, metadata: { source } })
      deferredSummaries.delete(sessionID)
      await ctx.storage.remove(summaryKey(sessionID))
      return true
    }
    const controller = new AbortController()
    // A foreign completion can free the slot this location is waiting for.
    void watchAutoSessions({
      events: ctx.event.subscribe({
        types: ["session.execution.succeeded"],
        signal: controller.signal,
      }),
      signal: controller.signal,
      run,
      onError: (error) => console.error(`[${source}] event subscription:`, error),
    })
    void run()

    return () => controller.abort()
  },
})
