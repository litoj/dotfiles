import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import test from "node:test"
import { preserveTerminalCursor } from "./terminal-cursor-core.mjs"

const paletteEvent = "palette"
const adapter = {
  CliRenderEvents: { PALETTE: paletteEvent },
  RGBA: { fromHex: (hex) => ({ hex }) },
}

function colors(cursorColor) {
  return {
    palette: [],
    defaultForeground: "#ffffff",
    defaultBackground: "#000000",
    cursorColor,
    mouseForeground: null,
    mouseBackground: null,
    tekForeground: null,
    tekBackground: null,
    highlightBackground: null,
    highlightForeground: null,
  }
}

class Renderer extends EventEmitter {
  constructor(cursorColor) {
    super()
    this.palette = colors(cursorColor)
    this.paletteQueries = 0
    this.postProcessFns = []
    this.cursorColors = []
  }

  async getPalette() {
    this.paletteQueries++
    return this.palette
  }

  setCursorColor(color) {
    this.cursorColors.push(color)
  }

  addPostProcessFn(fn) {
    this.postProcessFns.push(fn)
  }

  removePostProcessFn(fn) {
    this.postProcessFns = this.postProcessFns.filter((item) => item !== fn)
  }

  render() {
    for (const fn of this.postProcessFns) fn()
  }
}

async function setup(test, cursorColor = "#86e000") {
  const renderer = new Renderer(cursorColor)
  const cleanup = preserveTerminalCursor(renderer, adapter)
  test.after(cleanup)
  await Promise.resolve()
  return renderer
}

function hexValues(renderer) {
  return renderer.cursorColors.map((color) => color.hex)
}

test("the reported cursor color wins over renderable updates", async (test) => {
  const renderer = await setup(test)
  renderer.setCursorColor({ hex: "#eeeeee" })

  renderer.render()

  assert.deepEqual(hexValues(renderer), ["#eeeeee", "#86e000"])
})

test("palette events replace the cached cursor color", async (test) => {
  const renderer = await setup(test)
  renderer.render()
  renderer.emit(paletteEvent, colors("#123456"))
  assert.deepEqual(hexValues(renderer), ["#86e000"])

  renderer.render()

  assert.deepEqual(hexValues(renderer), ["#86e000", "#123456"])
})

test("an absent cursor color disables preservation", async (test) => {
  const renderer = await setup(test, null)
  renderer.render()
  assert.deepEqual(hexValues(renderer), [])

  renderer.emit(paletteEvent, colors("#86e000"))
  renderer.render()
  renderer.emit(paletteEvent, colors(null))
  renderer.render()

  assert.deepEqual(hexValues(renderer), ["#86e000"])
})

test("duplicate setup shares one registration until every cleanup", async (test) => {
  const renderer = new Renderer("#86e000")
  const first = preserveTerminalCursor(renderer, adapter)
  const second = preserveTerminalCursor(renderer, adapter)
  test.after(() => {
    first()
    second()
  })
  await Promise.resolve()

  assert.equal(renderer.paletteQueries, 1)
  assert.equal(renderer.listenerCount(paletteEvent), 1)
  assert.equal(renderer.postProcessFns.length, 1)
  first()
  renderer.render()
  assert.deepEqual(hexValues(renderer), ["#86e000"])

  second()
  assert.equal(renderer.listenerCount(paletteEvent), 0)
  assert.equal(renderer.postProcessFns.length, 0)
})

test("cleanup removes the palette listener and post-process hook", async () => {
  const renderer = new Renderer("#86e000")
  const cleanup = preserveTerminalCursor(renderer, adapter)
  await Promise.resolve()

  cleanup()
  cleanup()
  renderer.emit(paletteEvent, colors("#123456"))
  renderer.render()

  assert.equal(renderer.listenerCount(paletteEvent), 0)
  assert.equal(renderer.postProcessFns.length, 0)
  assert.deepEqual(hexValues(renderer), [])
})
