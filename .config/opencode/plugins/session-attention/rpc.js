import { Rpc } from "@opencode/plugin/rpc"

export const Attention = Rpc.define({
  id: "session-attention",
  methods: {},
  events: {
    focus: {
      schema: {
        type: "object",
        properties: {
          pid: { type: "integer", minimum: 1 },
          sessionID: { type: "string" },
        },
        required: ["pid", "sessionID"],
        additionalProperties: false,
      },
    },
  },
})
