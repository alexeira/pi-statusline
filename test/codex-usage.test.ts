import assert from "node:assert/strict"
import test from "node:test"
import { accountIdFromToken, parseCodexUsage } from "../lib/codex-usage.ts"

const window = (seconds: number, used: number) => ({ used_percent: used, limit_window_seconds: seconds, reset_at: 1797365716 })

test("codex usage maps windows by length, not by primary/secondary order", () => {
	const plus = JSON.stringify({
		plan_type: "plus",
		rate_limit: {
			primary_window: window(18000, 2),
			secondary_window: window(604800, 17),
		},
	})
	assert.deepEqual(parseCodexUsage(plus), { fiveHour: 2, weekly: 17 })

	const team = JSON.stringify({
		rate_limit: { primary_window: window(604800, 9.6), secondary_window: null },
	})
	assert.deepEqual(parseCodexUsage(team), { weekly: 10 })
})

test("codex usage rejects junk and empty payloads", () => {
	assert.equal(parseCodexUsage("nope"), undefined)
	assert.equal(parseCodexUsage(JSON.stringify({ plan_type: "plus" })), undefined)
	assert.equal(parseCodexUsage(JSON.stringify({ rate_limit: { primary_window: window(3600, 5) } })), undefined)
})

test("the account id comes from the access token claim", () => {
	const payload = Buffer.from(
		JSON.stringify({ "https://api.openai.com/auth": { chatgpt_account_id: "acct-1" } }),
	).toString("base64url")
	assert.equal(accountIdFromToken(`e30.${payload}.sig`), "acct-1")
	assert.equal(accountIdFromToken("e30.e30.sig"), undefined)
	assert.equal(accountIdFromToken("nope"), undefined)
})
