import assert from "node:assert/strict"
import test from "node:test"
import { brandStyle, detectBrand, paint } from "../lib/brand.ts"

const strip = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, "")

test("a provider id wins over the model id", () => {
	assert.equal(detectBrand("agy", "claude-opus-5-5"), "agy")
	assert.equal(detectBrand("agy-work", "gemini-4-neon"), "agy")
	assert.equal(detectBrand("claude-bridge", "claude-opus-5-5"), "claudecode")
	assert.equal(detectBrand("xai", "grok-4.7"), "xai")
	assert.equal(detectBrand("opencode", "big-pickle"), "opencode")
	assert.equal(detectBrand("opencode-go", "claude-haiku-5-5"), "opencode")
	assert.equal(detectBrand("openai", "gpt-6.2-sol"), "openai")
	assert.equal(detectBrand("openai-codex", "gpt-6.2-sol"), "openai")
	assert.equal(detectBrand("vercel", "deepseek/deepseek-v4.1-flash"), "vercel")
	assert.equal(detectBrand("vercel-ai-gateway", "deepseek/deepseek-v4.1-flash"), "vercel")
	assert.equal(detectBrand("google", "gemini-4-pro"), "gemini")
	assert.equal(detectBrand("google-vertex", "claude-opus-5-5"), "gemini")
	assert.equal(detectBrand("openrouter", "claude-opus-5-5"), "openrouter")
	assert.equal(detectBrand("deepseek", "deepseek-v4.1"), "deepseek")
	assert.equal(detectBrand("moonshotai", "kimi-k3"), "kimi")
	assert.equal(detectBrand("kimi-coding", "kimi-k3"), "kimi")
	assert.equal(detectBrand("qwen-token-plan", "qwen3-coder"), "qwen")
	assert.equal(detectBrand("zai", "glm-5.3"), "zai")
	assert.equal(detectBrand("github-copilot", "gpt-6.2-sol"), "copilot")
	assert.equal(detectBrand("groq", "llama-5"), "groq")
	assert.equal(detectBrand("ollama", "qwen3"), "ollama")
	assert.equal(detectBrand("mistral", "mistral-large"), "mistral")
	assert.equal(detectBrand("cerebras", "llama-5"), "cerebras")
	assert.equal(detectBrand("huggingface", "deepseek-v4"), "huggingface")
	assert.equal(detectBrand("meta", "muse-1"), "meta")
	assert.equal(detectBrand("google-ai-ultra", "gemini-4-neon"), "gemini")
	assert.equal(detectBrand("radius", "claude-opus-5-5"), "radius")
})

test("an unknown provider falls back to the model id, then to nothing", () => {
	assert.equal(detectBrand("acme", "claude-opus-5-5"), "claude")
	assert.equal(detectBrand("acme", "glm-5.3"), "zai")
	assert.equal(detectBrand("acme", "qwen3-coder"), "qwen")
	assert.equal(detectBrand("acme", "deepseek-v4-flash"), "deepseek")
	assert.equal(detectBrand("acme", "gemini-4-pro"), "gemini")
	assert.equal(detectBrand("acme", "kimi-k3"), "kimi")
	assert.equal(detectBrand("acme", "mistral-large"), "mistral")
	assert.equal(detectBrand("acme", "big-pickle"), undefined)
})

test("a known brand comes with glyph, color and logo", () => {
	assert.deepEqual(brandStyle("claude-bridge", "claude-opus-5-5"), {
		glyph: "⬢",
		logo: "claudecode.png",
		colors: ["#D97757"],
	})
	assert.deepEqual(brandStyle("anthropic", "claude-opus-5-5"), {
		glyph: "✻",
		logo: "claude.png",
		colors: ["#D97757"],
	})
	assert.deepEqual(brandStyle("vercel-ai-gateway", "m"), {
		glyph: "▲",
		logo: "vercel.png",
		colors: ["#FFFFFF"],
	})
	assert.deepEqual(brandStyle("zai", "glm-5.3"), { glyph: "◈", logo: "zai.png", colors: ["#FFFFFF"] })
	assert.deepEqual(brandStyle("meta", "muse-1"), { glyph: "∞", logo: "meta.png", colors: ["#0064E1", "#0073EE", "#0082FB"] })
	assert.deepEqual(brandStyle("radius", "claude-opus-5-5"), { glyph: "◢", logo: "radius.png", colors: ["#F6F6F6"] })
	assert.equal(brandStyle("acme", "model"), undefined)
})

test("a configured brand overrides detection and needs no color", () => {
	assert.deepEqual(brandStyle("acme", "m", { acme: { glyph: "◆" } }), { glyph: "◆", colors: ["#FFFFFF"], logo: undefined })
	assert.deepEqual(brandStyle("claude-bridge", "m", { "claude-bridge": { glyph: "✦", color: "#123456" } }), {
		glyph: "✦",
		colors: ["#123456"],
		logo: "claudecode.png",
	})
})

test("a solid brand paints the whole text in one color", () => {
	assert.equal(paint(["#D97757"], "Opus"), "\x1b[38;2;217;119;87mOpus\x1b[39m")
})

test("the agy gradient starts and ends blue, like the logo's legs, and keeps the text", () => {
	const style = brandStyle("agy", "gemini-4-neon")!
	const painted = paint(style.colors, "gemini-4-neon")
	assert.equal(strip(painted), "gemini-4-neon")
	assert.ok(painted.startsWith("\x1b[38;2;44;140;238mg"))
	assert.ok(painted.endsWith("\x1b[38;2;55;136;255mn\x1b[39m"))
})
