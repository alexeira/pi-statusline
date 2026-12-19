import assert from "node:assert/strict"
import test from "node:test"
import { DEFAULTS, parseConfig, resolveLogo } from "../lib/config.ts"

test("no config or broken json falls back to the defaults", () => {
	assert.deepEqual(parseConfig(""), DEFAULTS)
	assert.deepEqual(parseConfig("{not json"), DEFAULTS)
	assert.deepEqual(parseConfig("[]"), DEFAULTS)
})

test("only the keys given are overridden", () => {
	const config = parseConfig(JSON.stringify({ icons: "glyph", glyphs: { speed: ">>" } }))
	assert.equal(config.icons, "glyph")
	assert.deepEqual(config.glyphs, { cache: "\uf1c0", speed: ">>" })
	assert.deepEqual(config.usage, [])
	assert.deepEqual(config.brands, {})
})

test("an unknown icons value or usage entry is ignored", () => {
	const config = parseConfig(JSON.stringify({ icons: "image", usage: ["agy", 3] }))
	assert.equal(config.icons, "auto")
	assert.deepEqual(config.usage, ["agy"])
})

test("brands pass through untouched", () => {
	const brands = { acme: { glyph: "◆", color: "#FF8800" } }
	assert.deepEqual(parseConfig(JSON.stringify({ brands })).brands, brands)
})

test("a logo path resolves from the config directory, home or root", () => {
	assert.equal(resolveLogo("claude.png", "/a/b/statusline.json"), "/a/b/claude.png")
	assert.equal(resolveLogo("/x/y.png", "/a/b/statusline.json"), "/x/y.png")
	assert.match(resolveLogo("~/y.png", "/a/b/statusline.json"), /^\/.*\/y\.png$/)
})
