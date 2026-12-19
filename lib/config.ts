import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, isAbsolute, join, resolve } from "node:path"
import type { BrandOverride } from "./brand.ts"

export type Config = {
	icons: "auto" | "glyph"
	glyphs: { cache: string; speed: string }
	brands: Record<string, BrandOverride>
	usage: string[]
}

export const DEFAULTS: Config = {
	icons: "auto",
	glyphs: { cache: "\uf1c0", speed: "\u{F04C5}" },
	brands: {},
	usage: [],
}

export function configPath(): string {
	return process.env.PI_STATUSLINE_CONFIG || join(homedir(), ".pi", "agent", "statusline.json")
}

export function parseConfig(raw: string): Config {
	let data: Record<string, unknown>
	try {
		data = JSON.parse(raw)
	} catch {
		return DEFAULTS
	}
	if (!data || typeof data !== "object") return DEFAULTS
	const glyphs = typeof data.glyphs === "object" && data.glyphs ? (data.glyphs as Record<string, unknown>) : {}
	const brands = typeof data.brands === "object" && data.brands ? (data.brands as Record<string, BrandOverride>) : {}
	return {
		icons: data.icons === "glyph" ? "glyph" : "auto",
		glyphs: {
			cache: typeof glyphs.cache === "string" ? glyphs.cache : DEFAULTS.glyphs.cache,
			speed: typeof glyphs.speed === "string" ? glyphs.speed : DEFAULTS.glyphs.speed,
		},
		brands,
		usage: Array.isArray(data.usage) ? data.usage.filter((name): name is string => typeof name === "string") : [],
	}
}

export function loadConfig(path = configPath()): Config {
	try {
		return parseConfig(readFileSync(path, "utf8"))
	} catch {
		return DEFAULTS
	}
}

export function resolveLogo(logo: string, configFile: string): string {
	if (logo.startsWith("~")) return join(homedir(), logo.slice(1))
	return isAbsolute(logo) ? logo : resolve(dirname(configFile), logo)
}
