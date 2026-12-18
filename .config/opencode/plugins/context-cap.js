import { Plugin } from "@opencode/plugin"

const CAP = 250_000
// const CAP = 1000_000
// OpenCode assumes 200k for a model without a known limit.
// Limits in the primary config would bypass the cap, so the e-infra ones stand here.
const E_INFRA_CONTEXT = { default: 1_048_576, gemma4: 262_144 }

export default Plugin.define({
	id: "context-cap",
	async setup(ctx) {
		await ctx.model.transform((editor) => {
			// Limits set in the primary config are applied after this transform and win.
			for (const model of editor.list()) {
				editor.update(model.providerID, model.id, (draft) => {
					if (model.providerID === "e-infra")
						draft.limit.context = E_INFRA_CONTEXT[model.id] ?? E_INFRA_CONTEXT.default
					draft.limit.context = Math.min(draft.limit.context, CAP)
					// input is optional and compaction budgets from it when present
					if (draft.limit.input) draft.limit.input = Math.min(draft.limit.input, CAP)
				})
			}
		})
	},
})
