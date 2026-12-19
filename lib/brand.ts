export type Style = { glyph: string; colors: string[]; logo?: string }
export type BrandOverride = { glyph?: string; color?: string | string[]; logo?: string }

const BUILTIN: Record<string, Style> = {
	claude: { glyph: "✻", colors: ["#D97757"], logo: "claude.png" },
	claudecode: { glyph: "⬢", colors: ["#D97757"], logo: "claudecode.png" },
	xai: { glyph: "𝕏", colors: ["#FFFFFF"], logo: "xai.png" },
	agy: {
		glyph: "∩",
		logo: "agy.png",
		colors: [
			"#2C8CEE",
			"#2B8DE7",
			"#2D95D2",
			"#48ABA5",
			"#77BD6F",
			"#C0AD3D",
			"#EA633C",
			"#D8575F",
			"#9575B7",
			"#5C8BF3",
			"#428AFE",
			"#3788FF",
		],
	},
	opencode: { glyph: "▣", colors: ["#CFCECD"], logo: "opencode.png" },
	openai: { glyph: "⬡", colors: ["#FFFFFF"], logo: "openai.png" },
	vercel: { glyph: "▲", colors: ["#FFFFFF"], logo: "vercel.png" },
	gemini: { glyph: "✦", colors: ["#3186FF", "#14BB69", "#F6C013", "#FA4340"], logo: "gemini.png" },
	openrouter: { glyph: "⇄", colors: ["#FFFFFF"], logo: "openrouter.png" },
	deepseek: { glyph: "◆", colors: ["#4D6BFE"], logo: "deepseek.png" },
	kimi: { glyph: "◐", colors: ["#027AFF"], logo: "kimi.png" },
	qwen: { glyph: "◇", colors: ["#FFFFFF"], logo: "qwen.png" },
	zai: { glyph: "◈", colors: ["#FFFFFF"], logo: "zai.png" },
	copilot: { glyph: "◉", colors: ["#FFFFFF"], logo: "copilot.png" },
	groq: { glyph: "↯", colors: ["#F54F35"], logo: "groq.png" },
	ollama: { glyph: "☁", colors: ["#FFFFFF"], logo: "ollama.png" },
	mistral: { glyph: "▦", colors: ["#EA3326", "#EB5829", "#EE792F", "#F2A73B", "#F7D046"], logo: "mistral.png" },
	cerebras: { glyph: "◎", colors: ["#F15A29"], logo: "cerebras.png" },
	huggingface: { glyph: "☺", colors: ["#FFD21E"], logo: "huggingface.png" },
	meta: { glyph: "∞", colors: ["#0064E1", "#0073EE", "#0082FB"], logo: "meta.png" },
	radius: { glyph: "◢", colors: ["#F6F6F6"], logo: "radius.png" },
}

const PROVIDERS: Record<string, string> = {
	"claude-bridge": "claudecode",
	xai: "xai",
	openai: "openai",
	"openai-codex": "openai",
	opencode: "opencode",
	"opencode-go": "opencode",
	vercel: "vercel",
	"vercel-ai-gateway": "vercel",
	google: "gemini",
	"google-vertex": "gemini",
	"google-ai-ultra": "gemini",
	openrouter: "openrouter",
	deepseek: "deepseek",
	moonshotai: "kimi",
	"moonshotai-cn": "kimi",
	"kimi-coding": "kimi",
	zai: "zai",
	"zai-coding-cn": "zai",
	"github-copilot": "copilot",
	groq: "groq",
	ollama: "ollama",
	mistral: "mistral",
	cerebras: "cerebras",
	huggingface: "huggingface",
	meta: "meta",
	radius: "radius",
}

const MODEL_PATTERNS: [RegExp, string][] = [
	[/claude/i, "claude"],
	[/grok/i, "xai"],
	[/gemini/i, "gemini"],
	[/deepseek/i, "deepseek"],
	[/kimi|moonshot/i, "kimi"],
	[/glm/i, "zai"],
	[/qwen/i, "qwen"],
	[/mistral/i, "mistral"],
]

function providerBrand(provider: string): string | undefined {
	if (provider === "agy" || provider.startsWith("agy-")) return "agy"
	if (provider.startsWith("qwen-token-plan")) return "qwen"
	return PROVIDERS[provider]
}

export function detectBrand(provider: string, id: string): string | undefined {
	return providerBrand(provider) ?? MODEL_PATTERNS.find(([pattern]) => pattern.test(id))?.[1]
}

export function brandStyle(provider: string, id: string, overrides: Record<string, BrandOverride> = {}): Style | undefined {
	const builtin = BUILTIN[detectBrand(provider, id) ?? ""]
	const override = overrides[provider]
	if (override) {
		const colors = typeof override.color === "string" ? [override.color] : override.color
		return {
			glyph: override.glyph ?? builtin?.glyph ?? "●",
			colors: colors?.length ? colors : builtin ? [builtin.colors[0]] : ["#FFFFFF"],
			logo: override.logo ?? builtin?.logo,
		}
	}
	return builtin
}

function rgb(hex: string): [number, number, number] {
	const value = Number.parseInt(hex.slice(1), 16)
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function colorAt(stops: string[], t: number): [number, number, number] {
	if (stops.length === 1) return rgb(stops[0])
	const scaled = Math.min(Math.max(t, 0), 1) * (stops.length - 1)
	const index = Math.min(Math.floor(scaled), stops.length - 2)
	const local = scaled - index
	const [a, b] = [rgb(stops[index]), rgb(stops[index + 1])]
	return [0, 1, 2].map((channel) => Math.round(a[channel] + (b[channel] - a[channel]) * local)) as [number, number, number]
}

const fg = ([r, g, b]: [number, number, number]) => `\x1b[38;2;${r};${g};${b}m`

export function paint(colors: string[], text: string): string {
	if (colors.length === 0) return text
	if (colors.length === 1) return `${fg(rgb(colors[0]))}${text}\x1b[39m`
	const chars = Array.from(text)
	const last = Math.max(chars.length - 1, 1)
	return `${chars.map((char, i) => fg(colorAt(colors, chars.length === 1 ? 0.5 : i / last)) + char).join("")}\x1b[39m`
}
