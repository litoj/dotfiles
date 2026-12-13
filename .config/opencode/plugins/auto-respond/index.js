import { OpenCode } from "@opencode/client"
import { Service } from "@opencode/client/service"
import { Plugin } from "@opencode/plugin"
import { createCompletionHandler } from "./completion.js"
import { createAutoResponder } from "./responder.js"
import { setTPMRetryDelay } from "./retry.js"
import { createAutoScheduler } from "./scheduler.js"
import { createWorkerLimit } from "./worker-limit.js"

const agent = "agentic"
const source = "auto-respond"

export default Plugin.define({
  id: source,
  async setup(ctx) {
    const endpoint = await Service.discover({ version: ctx.app.version })
    if (!endpoint) throw new Error("Auto-respond requires the shared OpenCode service")

    const client = OpenCode.make({ baseUrl: endpoint.url, headers: Service.headers(endpoint) })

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

    const { complete, resumeSummary } = createCompletionHandler({ client, source })
    const respond = createAutoResponder({
      client,
      agent,
      onStop: complete,
      promptMetadata: { source },
    })
    const schedule = createAutoScheduler({
      client,
      handlers: { [agent]: respond, review: resumeSummary },
      onError: (sessionID, error) => console.error(`[${source}] ${sessionID}:`, error),
    })

    // A slot freed in one location can resume a session waiting in any other location.
    await ctx.session.hook("experimental.idle", async (event) => {
      const session = await client.session.get({ sessionID: event.sessionID })
      if (session.location.directory === ctx.location.directory) await run(schedule, event.sessionID)
    })
    void run(schedule)
  },
})

// Location instances share this queue so concurrent scans cannot prompt one session twice.
let scans = Promise.resolve()
function run(schedule, idleID) {
  scans = scans
    .then(() => schedule(idleID))
    .catch((error) => console.error(`[${source}] scheduler:`, error))
  return scans
}
