# Dotfiles requirements

## OpenCode

### Context cap

- One value in `context-cap.js` limits the context of every model with a larger window.
- A model with a smaller window keeps its real window.
- A model without a declared limit counts with its real window, never with the OpenCode default.
- Excluded: a model whose limit is set by hand in `opencode.json` keeps that limit.
