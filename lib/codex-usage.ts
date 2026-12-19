export type CodexUsage = { fiveHour?: number; weekly?: number }

type Window = { used_percent?: number | null; limit_window_seconds?: number | null }

const FIVE_HOURS = 18000
const WEEK = 604800

function windowOf(window: Window | null | undefined): { seconds: number; percent: number } | undefined {
	if (typeof window?.used_percent !== "number" || typeof window.limit_window_seconds !== "number") return undefined
	return { seconds: window.limit_window_seconds, percent: Math.round(window.used_percent) }
}

export function parseCodexUsage(raw: string): CodexUsage | undefined {
	let rate: { primary_window?: Window | null; secondary_window?: Window | null } | undefined
	try {
		rate = JSON.parse(raw)?.rate_limit
	} catch {
		return undefined
	}
	if (!rate) return undefined
	const usage: CodexUsage = {}
	for (const window of [rate.primary_window, rate.secondary_window]) {
		const parsed = windowOf(window)
		if (!parsed) continue
		if (parsed.seconds === FIVE_HOURS) usage.fiveHour = parsed.percent
		else if (parsed.seconds === WEEK) usage.weekly = parsed.percent
	}
	return usage.fiveHour !== undefined || usage.weekly !== undefined ? usage : undefined
}

export function accountIdFromToken(token: string): string | undefined {
	try {
		const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString())
		const accountId = payload?.["https://api.openai.com/auth"]?.chatgpt_account_id
		return typeof accountId === "string" && accountId ? accountId : undefined
	} catch {
		return undefined
	}
}
