const registrations = new WeakMap()

export function preserveTerminalCursor(renderer, { CliRenderEvents, RGBA }) {
  let registration = registrations.get(renderer)
  if (registration) {
    registration.references++
  } else {
    registration = { references: 1, disposed: false }
    registration.update = (palette) => {
      registration.cursorColor = palette.cursorColor ?? undefined
    }
    registration.apply = () => {
      if (registration.cursorColor) renderer.setCursorColor(RGBA.fromHex(registration.cursorColor))
    }
    registrations.set(renderer, registration)
    renderer.on(CliRenderEvents.PALETTE, registration.update)
    renderer.addPostProcessFn(registration.apply)
    void renderer
      .getPalette()
      .then((palette) => {
        if (!registration.disposed) registration.update(palette)
      })
      .catch(() => {})
  }

  let active = true
  return () => {
    if (!active) return
    active = false
    registration.references--
    if (registration.references > 0) return
    registration.disposed = true
    registrations.delete(renderer)
    renderer.off(CliRenderEvents.PALETTE, registration.update)
    renderer.removePostProcessFn(registration.apply)
  }
}
