import assert from "node:assert/strict"
import test from "node:test"
import { tokensPerSecond } from "../lib/speed.ts"

test("rate spans the first to the last delta", () => {
	assert.equal(tokensPerSecond(100, 1_000, 3_000), 50)
	assert.equal(tokensPerSecond(30, 1_000, 1_500), 60)
})

test("a single delta has no measurable span", () => {
	assert.equal(tokensPerSecond(40, 1_000, 1_000), undefined)
})

test("no deltas or no output leaves the rate unknown", () => {
	assert.equal(tokensPerSecond(40, undefined, 2_000), undefined)
	assert.equal(tokensPerSecond(40, 1_000, undefined), undefined)
	assert.equal(tokensPerSecond(0, 1_000, 2_000), undefined)
	assert.equal(tokensPerSecond(40, 2_000, 1_000), undefined)
})
