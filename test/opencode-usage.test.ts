import assert from "node:assert/strict"
import test from "node:test"
import { parseGoUsage } from "../lib/opencode-usage.ts"

const sample = JSON.stringify({
	location: { directory: "/Users/alexeira" },
	data: {
		workspace: { id: "wrk_01KZXP2G1G4JFXQ5D5FTW8HYAQ", name: "Default" },
		go: {
			rolling: { percent: 1, limited: false, resetsAt: 1797356958000 },
			weekly: { percent: 0, limited: false, resetsAt: 1797811200000 },
			monthly: { percent: 12.4, limited: false, resetsAt: 1800016717000 },
		},
		budgets: [],
	},
})

test("go usage reads the three windows as used percent", () => {
	assert.deepEqual(parseGoUsage(sample), { rolling: 1, weekly: 0, monthly: 12 })
	assert.equal(parseGoUsage("nope"), undefined)
	assert.equal(parseGoUsage(JSON.stringify({ data: { go: { rolling: { percent: 1 } } } })), undefined)
})
