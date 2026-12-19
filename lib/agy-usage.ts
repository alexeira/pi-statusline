export type AgyWindow = { fiveHour: number; weekly: number }

export type AgyUsage = { gemini?: AgyWindow; claude?: AgyWindow }

type Bucket = { window?: string; remaining_fraction?: number }
type Group = { name?: string; buckets?: Bucket[] }

function used(remaining: number): number {
	return Math.round((1 - remaining) * 100)
}

function windowOf(buckets: Bucket[]): AgyWindow | undefined {
	const five = buckets.find((bucket) => bucket.window === "5h")?.remaining_fraction
	const weekly = buckets.find((bucket) => bucket.window === "weekly")?.remaining_fraction
	if (typeof five !== "number" || typeof weekly !== "number") return undefined
	return { fiveHour: used(five), weekly: used(weekly) }
}

export function parseAgyUsage(raw: string): AgyUsage | undefined {
	let groups: Group[]
	try {
		groups = JSON.parse(raw)?.command?.data?.groups
	} catch {
		return undefined
	}
	if (!Array.isArray(groups)) return undefined
	const usage: AgyUsage = {}
	for (const group of groups) {
		const parsed = windowOf(group.buckets ?? [])
		if (!parsed) continue
		if (/gemini/i.test(group.name ?? "")) usage.gemini = parsed
		else if (/claude|gpt/i.test(group.name ?? "")) usage.claude = parsed
	}
	return usage.gemini || usage.claude ? usage : undefined
}

export function agyGroup(modelId: string): "gemini" | "claude" {
	return /gemini|orchestrator/i.test(modelId) ? "gemini" : "claude"
}
