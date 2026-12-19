import assert from "node:assert/strict"
import test from "node:test"
import { agyGroup, parseAgyUsage } from "../lib/agy-usage.ts"

const sample = JSON.stringify({
	command: {
		data: {
			groups: [
				{
					name: "Gemini Models",
					buckets: [
						{ window: "weekly", remaining_fraction: 0.4309391677379608 },
						{ window: "5h", remaining_fraction: 0.7181539535522461 },
					],
				},
				{
					name: "Claude and GPT models",
					buckets: [
						{ window: "weekly", remaining_fraction: 1 },
						{ window: "5h", remaining_fraction: 1 },
					],
				},
			],
		},
	},
})

test("agy remaining becomes used percent, weekly is not a 7-day window", () => {
	assert.deepEqual(parseAgyUsage(sample), {
		gemini: { fiveHour: 28, weekly: 57 },
		claude: { fiveHour: 0, weekly: 0 },
	})
	assert.equal(parseAgyUsage("nope"), undefined)
})

test("the model id picks the quota group", () => {
	assert.equal(agyGroup("gemini-4-neon"), "gemini")
	assert.equal(agyGroup("claude-opus-5-5"), "claude")
	assert.equal(agyGroup("gpt-oss-120b"), "claude")
})
