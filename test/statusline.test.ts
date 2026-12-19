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
const tui = { requestRender() {} }

function mount() {
	const handlers = new Map<string, ((...args: any[]) => unknown)[]>()
	let footer: Footer | undefined
	const ctx = {
		model: { provider: "acme", id: "big-pickle", name: "Big Pickle" },
		thinkingLevel: "high",
		modelRegistry: { getProviderAuth: async () => undefined },
		getContextUsage: () => ({ percent: 41, tokens: 82_000, contextWindow: 200_000 }),
		sessionManager: { getBranch: () => [] },
		cwd: "/work/dotfiles",
		ui: {
			setFooter: (factory: any) => {
				footer = factory(tui, theme, footerData)
			},
		},
	}
	statusline({
		on: (event: string, handler: (...args: any[]) => unknown) => {
			handlers.set(event, [...(handlers.get(event) ?? []), handler])
		},
	} as any)
	const emit = (event: string) => {
		for (const handler of handlers.get(event) ?? []) handler({}, ctx)
	}
	return {
		start: () => emit("session_start"),
		stop: () => emit("session_shutdown"),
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
