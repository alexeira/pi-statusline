import assert from "node:assert/strict"
import { unlinkSync, writeFileSync } from "node:fs"
import test from "node:test"
import statusline from "../extensions/statusline.ts"

type Footer = { render(width: number): string[] }

const theme = { fg: (_color: string, text: string) => text }
const footerData = {
	onBranchChange: () => () => {},
	getGitBranch: () => "main",
	getExtensionStatuses: () => new Map([["note", "2 files"]]),
}
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function mount(options: { provider?: string; apiKey?: string } = {}) {
	const handlers = new Map<string, ((...args: any[]) => unknown)[]>()
	let footer: Footer | undefined
	let renders = 0
	const tui = { requestRender: () => renders++ }
	const provider = options.provider ?? "acme"
	const ctx = {
		model: { provider, id: "big-pickle", name: "Big Pickle" },
		thinkingLevel: "high",
		modelRegistry: {
			getProviderAuth: async () => (options.apiKey ? { auth: { apiKey: options.apiKey } } : undefined),
		},
		getContextUsage: () => ({ percent: 41, tokens: 82_000, contextWindow: 200_000 }),
		sessionManager: { getBranch: () => branch },
		cwd: "/work/dotfiles",
		ui: {
			setFooter: (factory: any) => {
				footer = factory(tui, theme, footerData)
			},
		},
	}
	let branch: any[] = []
	statusline({
		on: (event: string, handler: (...args: any[]) => unknown) => {
			handlers.set(event, [...(handlers.get(event) ?? []), handler])
		},
	} as any)
	const emit = (event: string, payload: any = {}) => {
		for (const handler of handlers.get(event) ?? []) handler(payload, ctx)
	}
	return {
		ctx,
		emit,
		start: () => emit("session_start"),
		stop: () => emit("session_shutdown"),
		renders: () => renders,
		setBranch: (entries: any[]) => {
			branch = entries
		},
		render: () => {
			assert.ok(footer, "session_start installs the footer")
			return strip(footer.render(200).join("\n"))
		},
	}
}

const strip = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, "")

test("an unknown provider uses the accent dot and the other segments stay", () => {
	const app = mount()
	app.start()
	const line = app.render()
	app.stop()
	assert.equal(line, "● Big Pickle (high) | ctx 41% (82k/200k) | dotfiles | main | 2 files")
})

test("a configured brand replaces the dot and paints the name", () => {
	const config = "/tmp/pi-statusline-test-config.json"
	writeFileSync(config, JSON.stringify({ brands: { acme: { glyph: "✻", color: "#FF8800" } } }))
	process.env.PI_STATUSLINE_CONFIG = config
	const app = mount()
	app.start()
	const line = app.render()
	app.stop()
	delete process.env.PI_STATUSLINE_CONFIG
	unlinkSync(config)
	assert.ok(line.startsWith("✻ Big Pickle (high)"), line)
})

const usage = { input: 100, cacheRead: 900, cacheWrite: 0, output: 500 }
const assistant = (id: string) => ({ type: "message", id, message: { role: "assistant", stopReason: "stop", usage } })
const delta = { message: { role: "assistant" }, assistantMessageEvent: { type: "text_delta" } }

function measureTurn(app: ReturnType<typeof mount>) {
	app.emit("message_start", { message: { role: "assistant" } })
	app.emit("message_end", { message: { ...assistant("m1").message, durationMs: 5_000 } })
}

test("a reply that streams in one burst is timed by the whole request", async () => {
	const app = mount()
	app.start()
	app.emit("message_start", { message: { role: "assistant" } })
	app.emit("message_update", delta)
	await sleep(9)
	app.emit("message_update", delta)
	app.emit("message_end", {
		message: { role: "assistant", stopReason: "stop", usage: { ...usage, output: 811 }, durationMs: 8_110 },
	})
	assert.match(app.render(), / 100 tok\/s/)
	app.stop()
})

test("speed and cache rate stay on screen when the next message starts", () => {
	const app = mount()
	app.start()
	app.setBranch([assistant("m1")])
	measureTurn(app)
	const before = app.render()
	assert.match(before, /tok\/s/)
	assert.match(before, /90%/)
	const renders = app.renders()
	app.emit("message_start", { message: { role: "assistant" } })
	assert.equal(app.render(), before)
	assert.equal(app.renders(), renders)
	app.stop()
})

test("an aborted turn keeps the last measured speed", () => {
	const app = mount()
	app.start()
	measureTurn(app)
	const before = app.render()
	app.emit("message_start", { message: { role: "assistant" } })
	app.emit("message_end", { message: { role: "assistant", stopReason: "aborted", usage: { ...usage, output: 0 } } })
	assert.equal(app.render(), before)
	app.stop()
})

const headers = {
	"anthropic-ratelimit-unified-5h-utilization": "0.42",
	"anthropic-ratelimit-unified-7d-utilization": "0.31",
}

test("quota limits are cached per provider and stay across a model switch", () => {
	const app = mount()
	app.start()
	app.emit("after_provider_response", { headers })
	const line = app.render()
	assert.match(line, /5h 42% ~ 7d 31%/)
	app.ctx.model = { provider: "other", id: "x", name: "Other" } as any
	app.emit("model_select", { model: app.ctx.model })
	assert.doesNotMatch(app.render(), /5h 42%/)
	app.ctx.model = { provider: "acme", id: "big-pickle", name: "Big Pickle" } as any
	app.emit("model_select", { model: app.ctx.model })
	assert.match(app.render(), /5h 42% ~ 7d 31%/)
	app.stop()
})

test("the same response headers do not request another render", () => {
	const app = mount()
	app.start()
	app.emit("after_provider_response", { headers })
	const renders = app.renders()
	app.emit("after_provider_response", { headers })
	assert.equal(app.renders(), renders)
	app.stop()
})

test("vercel token pass credit shows and stays when the next refresh fails", async () => {
	const config = "/tmp/pi-statusline-vercel-config.json"
	writeFileSync(config, JSON.stringify({ usage: ["vercel"] }))
	process.env.PI_STATUSLINE_CONFIG = config
	const originalFetch = globalThis.fetch
	let calls = 0
	globalThis.fetch = (async () => {
		calls++
		if (calls === 1) {
			return new Response(
				JSON.stringify({ token_pass: { granted: "100", remaining: "80", window: { limit: "20", used: "5" } } }),
			)
		}
		return new Response("nope", { status: 500 })
	}) as any
	const app = mount({ provider: "vercel", apiKey: "key" })
	app.start()
	await sleep(10)
	const line = app.render()
	assert.match(line, /5h 25% mo 20%/)
	assert.doesNotMatch(line, /pass \$/)
	app.emit("model_select", { model: app.ctx.model })
	await sleep(10)
	assert.equal(app.render(), line)
	app.stop()
	globalThis.fetch = originalFetch
	delete process.env.PI_STATUSLINE_CONFIG
	unlinkSync(config)
})
