import { OpenCode } from "@opencode/client"
import { Service } from "@opencode/client/service"
import { Plugin } from "@opencode/plugin"
import { createAttention, hasRunningSubagents, watchedEvents } from "./attention.js"
import { createDesktop } from "./desktop.js"
import { createEventClaim } from "./event-claim.js"
import { Attention } from "./rpc.js"

const source = "session-attention"
const claimEvent = createEventClaim()

export default Plugin.define({
  id: source,
  async setup(ctx) {
    const started = Date.now()
    const desktop = createDesktop()
    const endpoint = await Service.discover({ version: ctx.app.version })
    if (!endpoint) throw new Error(`${source} requires the shared OpenCode service`)
    const client = OpenCode.make({ baseUrl: endpoint.url, headers: Service.headers(endpoint) })
    let attention
    const registration = await ctx.rpc.register(Attention, {
      claim: (input) => attention.claim(input),
    })
    attention = createAttention({
      desktop,
      getSession: (input) => ctx.session.get(input),
      emit: (type, data) => registration.events.emit(type, data),
      hasRunningWork: (sessionID) =>
        hasRunningSubagents(sessionID, (input) => client.experimental.job.list(input)),
    })

    const controller = new AbortController()
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({ types: watchedEvents, signal: controller.signal })) {
          if (event.location && event.location.directory !== ctx.location.directory) continue
          if (event.created < started || !(await claimEvent(event))) continue
          try {
            await attention.attend(event)
          } catch (error) {
            console.error(`[${source}] ${event.type}:`, error)
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) console.error(`[${source}] event subscription:`, error)
      }
    })()

    return () => {
      controller.abort()
      void registration.dispose().catch((error) => console.error(`[${source}] RPC cleanup:`, error))
    }
  },
})
