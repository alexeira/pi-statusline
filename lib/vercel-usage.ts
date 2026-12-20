export type VercelUsage = {
	granted?: number
	remaining?: number
	window?: { limit: number; used: number }
}

const toNumber = (value: unknown): number | undefined => {
	if (typeof value === "number" && Number.isFinite(value)) return value
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value)
		return Number.isFinite(parsed) ? parsed : undefined
	}
	return undefined
}

export function parseVercelUsage(raw: string): VercelUsage | undefined {
	let data: any
	try {
		data = JSON.parse(raw)
	} catch {
		return undefined
	}
	const pass = data?.token_pass
	if (!pass || typeof pass !== "object") return undefined
	const granted = toNumber(pass.granted)
	const remaining = toNumber(pass.remaining)
	const limit = toNumber(pass.window?.limit)
	const used = toNumber(pass.window?.used)
	if (remaining === undefined && limit === undefined) return undefined
	return {
		granted,
		remaining,
		window: limit !== undefined && used !== undefined && limit > 0 ? { limit, used } : undefined,
	}
}
