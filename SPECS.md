# Dotfiles requirements

## OpenCode

### Context cap

- One value in `context-cap.js` limits the context of every model with a larger window.
- A model with a smaller window keeps its real window.
- A model without a declared limit counts with its real window, never with the OpenCode default.
- Excluded: a model whose limit is set by hand in `opencode.json` keeps that limit.

## OmO

### Context cap

- A main agent keeps at most 400k of conversation.
- A subagent keeps at most 250k of conversation, on every provider and in every run mode.
- Output space comes on top of both limits.
- A model with a smaller window keeps its real window.
- A large model without a subagent limit causes a warning at session start.
- Excluded: the compaction model keeps its full window, because it reads a whole main conversation.
- Applying a limit never changes the default model.
