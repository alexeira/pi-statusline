export type GoUsage = { rolling: number; weekly: number; monthly: number }

type Meter = { percent?: number; limited?: boolean }

function percentOf(meter: Meter | undefined): number | undefined {
	if (typeof meter?.percent !== "number") return undefined
	return Math.round(meter.percent)
}

export function parseGoUsage(raw: string): GoUsage | undefined {
	let go: { rolling?: Meter; weekly?: Meter; monthly?: Meter } | undefined
	try {
		go = JSON.parse(raw)?.data?.go
	} catch {
		return undefined
	}
	if (!go) return undefined
	const rolling = percentOf(go.rolling)
	const weekly = percentOf(go.weekly)
	const monthly = percentOf(go.monthly)
	if (rolling === undefined || weekly === undefined || monthly === undefined) return undefined
	return { rolling, weekly, monthly }
}
