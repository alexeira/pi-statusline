import assert from "node:assert/strict"
import test from "node:test"
import { tokensPerSecond } from "../lib/speed.ts"

test("rate spans the whole request", () => {
	assert.equal(tokensPerSecond(100, 2_000), 50)
	assert.equal(tokensPerSecond(30, 500), 60)
})

test("no duration or no output leaves the rate unknown", () => {
	assert.equal(tokensPerSecond(40, undefined), undefined)
	assert.equal(tokensPerSecond(40, 0), undefined)
	assert.equal(tokensPerSecond(0, 1_000), undefined)
})
