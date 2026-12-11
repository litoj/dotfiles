import { Rpc } from "@opencode/plugin/rpc"

export const Attention = Rpc.define({
  id: "session-attention",
  methods: {
    claim: {
      input: {
        type: "object",
        properties: {
          requestID: { type: "string" },
          pid: { type: "integer", minimum: 1 },
        },
        required: ["requestID", "pid"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          accepted: { type: "boolean" },
        },
        required: ["accepted"],
        additionalProperties: false,
      },
    },
  },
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
    locate: {
      schema: {
        type: "object",
        properties: {
          requestID: { type: "string" },
          sessionID: { type: "string" },
        },
        required: ["requestID", "sessionID"],
        additionalProperties: false,
      },
    },
  },
})
