/**
 * Output tokens over the whole request, time to first token included. Stream deltas cannot
 * time it: providers buffer them, and a reply flushed in one burst spans a few milliseconds.
 */
export function tokensPerSecond(output: number, durationMs: number | undefined): number | undefined {
	if (!(output > 0) || durationMs === undefined || !(durationMs > 0)) return undefined
	return output / (durationMs / 1000)
}
