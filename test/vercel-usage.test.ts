import assert from "node:assert/strict"
import test from "node:test"
import { parseVercelUsage } from "../lib/vercel-usage.ts"

test("vercel usage reads token pass credit and its 5-hour window", () => {
	const raw = JSON.stringify({
		balance: "0",
		total_used: "4.50",
		token_pass: {
			remaining: "12.34",
			resets_at: "2026-12-01T00:00:00.000Z",
			window: { limit: "4.00", used: "1.25", started_at: null, resets_at: null },
		},
	})
	assert.deepEqual(parseVercelUsage(raw), { remaining: 12.34, window: { limit: 4, used: 1.25 } })
})

test("a pass without a 5-hour window (Token Pass Plus) still parses", () => {
	const raw = JSON.stringify({ token_pass: { remaining: "95.5", window: null } })
	assert.deepEqual(parseVercelUsage(raw), { remaining: 95.5, window: undefined })
})

test("vercel usage rejects junk and team without token pass", () => {
	assert.equal(parseVercelUsage("nope"), undefined)
	assert.equal(parseVercelUsage(JSON.stringify({ balance: "5", token_pass: null })), undefined)
	assert.equal(parseVercelUsage(JSON.stringify({ token_pass: { remaining: null, window: null } })), undefined)
	assert.deepEqual(parseVercelUsage(JSON.stringify({ token_pass: { remaining: "1", window: { limit: "0", used: "0" } } })), {
		remaining: 1,
		window: undefined,
	})
})
