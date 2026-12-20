import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, join } from "node:path"
import { fileURLToPath } from "node:url"
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent"
import { getCapabilities, Image, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui"
import { type AgyUsage, agyGroup } from "../lib/agy-usage.ts"
import { brandStyle, paint, type Style } from "../lib/brand.ts"
import type { CodexUsage } from "../lib/codex-usage.ts"
import { type Config, configPath, loadConfig, resolveLogo } from "../lib/config.ts"
import type { GoUsage } from "../lib/opencode-usage.ts"
import type { VercelUsage } from "../lib/vercel-usage.ts"
import { tokensPerSecond } from "../lib/speed.ts"
import { fetchAgyUsage, fetchCodexUsage, fetchGoUsage, fetchVercelUsage } from "../lib/usage.ts"

type Limits = { fiveHour?: number; sevenDay?: number }
type ProviderAuth = { auth: { apiKey?: string } }

const SEPARATOR = " | "
const LOGOS_DIR = fileURLToPath(new URL("../assets/logos/", import.meta.url))
const AGY_REFRESH_MS = 60_000
const GO_REFRESH_MS = 30_000
const CODEX_REFRESH_MS = 15_000
const VERCEL_REFRESH_MS = 60_000
const USAGE_TICK_MS = 15_000

const fmtTokens = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`)

const cacheHitRate = (usage: { input: number; cacheRead: number; cacheWrite: number }) => {
	const prompt = usage.input + usage.cacheRead + usage.cacheWrite
	return prompt > 0 ? Math.round((usage.cacheRead / prompt) * 100) : undefined
}

const tone = (pct: number) => (pct >= 90 ? "error" : pct >= 70 ? "warning" : "success")

function logoImage(file: string): Image {
	const data = readFileSync(file).toString("base64")
	return new Image(data, "image/png", { fallbackColor: (s: string) => s }, { maxWidthCells: 2, maxHeightCells: 1 })
}

function wrap(parts: string[], width: number, separator: string): string[] {
	const lines: string[] = []
	let line = ""
	for (const part of parts) {
		if (!line) {
			line = part
			continue
		}
		const joined = line + separator + part
		if (visibleWidth(joined) <= width) {
			line = joined
		} else {
			lines.push(line)
			line = part
		}
	}
	if (line) lines.push(line)
	return lines.map((l) => truncateToWidth(l, width))
}

export default function (pi: ExtensionAPI) {
	let config: Config = loadConfig()
	let configFile = configPath()
	let requestRender: (() => void) | undefined
	let limitsByProvider: Record<string, Limits> = {}
	let agyUsage: AgyUsage | undefined
	let agyFetchedAt = 0
	let goUsage: GoUsage | undefined
	let goFetchedAt = 0
	let codexUsage: CodexUsage | undefined
	let codexFetchedAt = 0
	let vercelUsage: VercelUsage | undefined
	let vercelFetchedAt = 0
	let providerAuth: ((id: string) => Promise<ProviderAuth | undefined>) | undefined
	let provider = ""
	let usageTimer: ReturnType<typeof setInterval> | undefined
	let firstTokenAt: number | undefined
	let lastDeltaAt: number | undefined
	let lastTokensPerSecond: number | undefined
	let lastHitRate: number | undefined

	const isAgy = (name: string) => config.usage.includes("agy") && (name === "agy" || name.startsWith("agy-"))
	const isGo = (name: string) => config.usage.includes("opencode-go") && name === "opencode-go"
	const isOpenAI = (name: string) => config.usage.includes("openai-codex") && (name === "openai" || name === "openai-codex")
	const isVercel = (name: string) => config.usage.includes("vercel") && name === "vercel"

	const refresh = () => requestRender?.()

	const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

	const refreshUsage = () => {
		if (isAgy(provider)) refreshAgy()
		if (isGo(provider)) refreshGo()
		if (isOpenAI(provider)) refreshCodex()
		if (isVercel(provider)) refreshVercel()
	}

	const refreshAgy = (force = false) => {
		if (!force && Date.now() - agyFetchedAt < AGY_REFRESH_MS) return
		agyFetchedAt = Date.now()
		void fetchAgyUsage().then((parsed) => {
			if (!parsed || same(parsed, agyUsage)) return
			agyUsage = parsed
			refresh()
		})
	}

	const refreshGo = (force = false) => {
		if (!force && Date.now() - goFetchedAt < GO_REFRESH_MS) return
		goFetchedAt = Date.now()
		void fetchGoUsage().then((parsed) => {
			if (!parsed || same(parsed, goUsage)) return
			goUsage = parsed
			refresh()
		})
	}

	const refreshCodex = (force = false) => {
		if (!force && Date.now() - codexFetchedAt < CODEX_REFRESH_MS) return
		codexFetchedAt = Date.now()
		void (async () => {
			const token = await providerAuth?.("openai-codex").then((resolved) => resolved?.auth.apiKey).catch(() => undefined)
			const parsed = await fetchCodexUsage(token)
			if (!parsed || same(parsed, codexUsage)) return
			codexUsage = parsed
			refresh()
		})()
	}

	const refreshVercel = (force = false) => {
		if (!force && Date.now() - vercelFetchedAt < VERCEL_REFRESH_MS) return
		vercelFetchedAt = Date.now()
		void (async () => {
			const token = await providerAuth?.("vercel").then((resolved) => resolved?.auth.apiKey).catch(() => undefined)
			const parsed = await fetchVercelUsage(token)
			if (!parsed || same(parsed, vercelUsage)) return
			vercelUsage = parsed
			refresh()
		})()
	}

	pi.on("session_start", (_event, ctx) => {
		config = loadConfig()
		configFile = configPath()
		agyFetchedAt = 0
		goFetchedAt = 0
		codexFetchedAt = 0
		vercelFetchedAt = 0
		firstTokenAt = undefined
		lastDeltaAt = undefined
		lastTokensPerSecond = undefined
		lastHitRate = undefined
		providerAuth = (id) => ctx.modelRegistry.getProviderAuth(id)
		provider = ctx.model?.provider ?? ""
		if (usageTimer) clearInterval(usageTimer)
		usageTimer = setInterval(refreshUsage, USAGE_TICK_MS)
		if (isAgy(provider)) refreshAgy(true)
		if (isGo(provider)) refreshGo(true)
		if (isOpenAI(provider)) refreshCodex(true)
		if (isVercel(provider)) refreshVercel(true)
		ctx.ui.setFooter((tui, theme, footerData) => {
			requestRender = () => tui.requestRender()
			const unsubscribe = footerData.onBranchChange(() => tui.requestRender())
			const useImages = config.icons !== "glyph" && getCapabilities().images !== null
			const logos: Record<string, Image> = {}

			const logoFile = (style: Style | undefined): string | undefined => {
				const logo = style?.logo
				if (!logo) return undefined
				const external = logo.startsWith("~") || logo.includes("/") || logo.includes("\\")
				return external ? resolveLogo(logo, configFile) : join(LOGOS_DIR, logo)
			}

			const modelSegment = (): string => {
				const id = ctx.model?.id ?? "no-model"
				const name = (ctx.model?.name ?? id).replace(/^Claude\s+/i, "")
				const level = ctx.thinkingLevel
				const effort = level && level !== "off" ? ` (${level})` : ""
				const style = brandStyle(ctx.model?.provider ?? "", id, config.brands)
				const file = logoFile(style)
				let icon: string
				if (useImages && file && existsSync(file)) {
					logos[file] ??= logoImage(file)
					icon = logos[file]!.render(80)[0] + "   "
				} else {
					icon = style ? `${paint(style.colors, style.glyph)} ` : theme.fg("accent", "● ")
				}
				const label = style ? paint(style.colors, name) : theme.fg("accent", name)
				return icon + label + theme.fg("muted", effort)
			}

			const prefix = (glyph: string) => (glyph ? `${glyph} ` : "")

			const parts = (): string[] => {
				const out: string[] = [modelSegment()]

				const limits = limitsByProvider[provider]
				if (limits?.fiveHour !== undefined && limits.sevenDay !== undefined) {
					const five = theme.fg(tone(limits.fiveHour), `5h ${limits.fiveHour}%`)
					const seven = theme.fg(tone(limits.sevenDay), `7d ${limits.sevenDay}%`)
					out.push(`${five} ~ ${seven}`)
				}
				if (isAgy(provider) && agyUsage) {
					const active = agyGroup(ctx.model?.id ?? "")
					const pair = (label: string, window: { fiveHour: number; weekly: number } | undefined) =>
						window
							? `${label} ${theme.fg(tone(window.fiveHour), `5h ${window.fiveHour}%`)} ${theme.fg(tone(window.weekly), `wk ${window.weekly}%`)}`
							: ""
					const order = active === "gemini" ? (["gemini", "claude"] as const) : (["claude", "gemini"] as const)
					const text = order.map((group) => pair(group === "gemini" ? "gem" : "cl", agyUsage?.[group])).filter(Boolean)
					if (text.length) out.push(text.join(theme.fg("dim", " · ")))
				}

				if (isGo(provider) && goUsage) {
					const go = (label: string, pct: number) => `${label} ${theme.fg(tone(pct), `${pct}%`)}`
					out.push([go("5h", goUsage.rolling), go("wk", goUsage.weekly), go("mo", goUsage.monthly)].join(" "))
				}

				if (isOpenAI(provider) && codexUsage) {
					const window = (label: string, pct: number | undefined) =>
						pct === undefined ? "" : `${label} ${theme.fg(tone(pct), `${pct}%`)}`
					const text = [window("5h", codexUsage.fiveHour), window("wk", codexUsage.weekly)].filter(Boolean)
					if (text.length) out.push(text.join(" "))
				}

				if (isVercel(provider) && vercelUsage) {
					const text: string[] = []
					if (vercelUsage.remaining !== undefined) {
						const allowance = vercelUsage.window ? vercelUsage.window.limit * 5 : undefined
						const label = `pass $${vercelUsage.remaining.toFixed(2)}`
						if (allowance) {
							const used = Math.max(0, Math.min(100, Math.round((1 - vercelUsage.remaining / allowance) * 100)))
							text.push(theme.fg(tone(used), label))
						} else {
							text.push(theme.fg("muted", label))
						}
					}
					if (vercelUsage.window) {
						const pct = Math.max(0, Math.min(100, Math.round((vercelUsage.window.used / vercelUsage.window.limit) * 100)))
						text.push(`5h ${theme.fg(tone(pct), `${pct}%`)}`)
					}
					if (text.length) out.push(text.join(" "))
				}

				const usage = ctx.getContextUsage()
				if (usage && usage.percent !== null && usage.tokens !== null) {
					const pct = Math.round(usage.percent)
					out.push(
						theme.fg(tone(pct), `ctx ${pct}%`) +
							theme.fg("muted", ` (${fmtTokens(usage.tokens)}/${fmtTokens(usage.contextWindow)})`),
					)
				} else {
					out.push(theme.fg("muted", "ctx --"))
				}

				const entries = ctx.sessionManager.getBranch()
				const turn = entries.findLast((entry) => entry.type === "message" && entry.message.role === "assistant")
				const turnUsage = turn?.type === "message" && turn.message.role === "assistant" ? turn.message.usage : undefined
				const measuredHitRate = turnUsage && turnUsage.cacheRead + turnUsage.cacheWrite > 0 ? cacheHitRate(turnUsage) : undefined
				if (measuredHitRate !== undefined) lastHitRate = measuredHitRate
				if (lastHitRate !== undefined) out.push(theme.fg("muted", `${prefix(config.glyphs.cache)}${lastHitRate}%`))
				if (lastTokensPerSecond !== undefined) {
					out.push(theme.fg("muted", `${prefix(config.glyphs.speed)}${Math.round(lastTokensPerSecond)} tok/s`))
				}

				const cwd = ctx.cwd
				out.push(cwd === homedir() ? "~" : basename(cwd))

				const branch = footerData.getGitBranch()
				if (branch) out.push(theme.fg("accent", branch))

				for (const [, text] of footerData.getExtensionStatuses()) out.push(text)
				return out
			}

			return {
				dispose() {
					unsubscribe()
					requestRender = undefined
				},
				invalidate() {},
				render(width: number): string[] {
					const separator = theme.fg("dim", SEPARATOR)
					return wrap(parts(), width, separator)
				},
			}
		})
	})

	pi.on("message_start", (event) => {
		if (event.message.role !== "assistant") return
		firstTokenAt = undefined
		lastDeltaAt = undefined
	})

	pi.on("message_update", (event) => {
		if (event.message.role !== "assistant") return
		if (!event.assistantMessageEvent.type.endsWith("_delta")) return
		const now = Date.now()
		firstTokenAt ??= now
		lastDeltaAt = now
	})

	pi.on("message_end", (event) => {
		if (event.message.role !== "assistant") return
		const stop = event.message.stopReason
		const measured =
			stop === "aborted" || stop === "error"
				? undefined
				: tokensPerSecond(event.message.usage.output, firstTokenAt, lastDeltaAt)
		if (measured !== undefined) lastTokensPerSecond = measured
		firstTokenAt = undefined
		lastDeltaAt = undefined
		refresh()
	})

	pi.on("after_provider_response", (event) => {
		const headers = (event.headers ?? {}) as Record<string, string | undefined>
		const read = (name: string): number | undefined => {
			const value = headers[name] ?? headers[name.toLowerCase()]
			if (value === undefined) return undefined
			const fraction = Number(value)
			return Number.isNaN(fraction) ? undefined : Math.round(fraction * 100)
		}
		const fiveHour = read("anthropic-ratelimit-unified-5h-utilization")
		const sevenDay = read("anthropic-ratelimit-unified-7d-utilization")
		if (fiveHour === undefined && sevenDay === undefined) return
		const previous = limitsByProvider[provider] ?? {}
		const next = { fiveHour: fiveHour ?? previous.fiveHour, sevenDay: sevenDay ?? previous.sevenDay }
		if (same(next, previous)) return
		limitsByProvider[provider] = next
		refresh()
		refreshUsage()
	})

	pi.on("model_select", (event) => {
		provider = event.model.provider
		firstTokenAt = undefined
		lastDeltaAt = undefined
		if (isAgy(provider)) refreshAgy(true)
		if (isGo(provider)) refreshGo(true)
		if (isOpenAI(provider)) refreshCodex(true)
		if (isVercel(provider)) refreshVercel(true)
		refresh()
	})

	for (const event of ["thinking_level_select", "turn_end", "agent_end"] as const) {
		pi.on(event, () => {
			refreshUsage()
			refresh()
		})
	}

	pi.on("session_shutdown", () => {
		if (usageTimer) {
			clearInterval(usageTimer)
			usageTimer = undefined
		}
	})
}
