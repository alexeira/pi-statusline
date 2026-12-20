import assert from "node:assert/strict"
import test from "node:test"
import { parseVercelUsage } from "../lib/vercel-usage.ts"

test("vercel usage reads token pass credit and its 5-hour window", () => {
	const raw = JSON.stringify({
		balance: "0",
		total_used: "4.50",
		token_pass: {
			granted: "100",
			remaining: "12.34",
			resets_at: "2026-12-01T00:00:00.000Z",
			window: { limit: "4.00", used: "1.25", started_at: null, resets_at: null },
		},
	})
	assert.deepEqual(parseVercelUsage(raw), { granted: 100, remaining: 12.34, window: { limit: 4, used: 1.25 } })
})

test("a pass without a 5-hour window (Token Pass Plus) still parses", () => {
	const raw = JSON.stringify({ token_pass: { remaining: "95.5", window: null } })
	assert.deepEqual(parseVercelUsage(raw), { granted: undefined, remaining: 95.5, window: undefined })
})

test("vercel usage rejects junk and team without token pass", () => {
	assert.equal(parseVercelUsage("nope"), undefined)
	assert.equal(parseVercelUsage(JSON.stringify({ balance: "5", token_pass: null })), undefined)
	assert.equal(parseVercelUsage(JSON.stringify({ token_pass: { remaining: null, window: null } })), undefined)
	assert.deepEqual(parseVercelUsage(JSON.stringify({ token_pass: { remaining: "1", window: { limit: "0", used: "0" } } })), {
		granted: undefined,
		remaining: 1,
		window: undefined,
	})
})

test("the live credits payload parses to dollars and a 5-hour percent", () => {
	const raw = JSON.stringify({
		balance: "5",
		token_pass: {
			granted: "5",
			remaining: "4.6130749954",
			resets_at: "2027-01-18T08:00:00.000Z",
			window: {
				limit: "1",
				resets_at: "2026-12-20T17:00:11.163Z",
				started_at: "2026-12-20T12:00:11.163Z",
				used: "0.081452442",
			},
		},
		total_used: "0.3869250046",
	})
	const usage = parseVercelUsage(raw)
	assert.deepEqual(usage, { granted: 5, remaining: 4.6130749954, window: { limit: 1, used: 0.081452442 } })
	assert.equal(usage?.granted ? Math.round((1 - (usage.remaining ?? 0) / usage.granted) * 100) : undefined, 8)
	assert.equal(usage?.window?.limit ? Math.round((usage.window.used / usage.window.limit) * 100) : undefined, 8)
})
