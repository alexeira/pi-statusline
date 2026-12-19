/**
 * Decode speed of one assistant message: output tokens over the span between the first
 * and last streamed delta. A message that arrived in a single chunk has no measurable
 * span, so the rate stays unknown instead of falling back to the stream tail.
 */
export function tokensPerSecond(
	output: number,
	firstDeltaAt: number | undefined,
	lastDeltaAt: number | undefined,
): number | undefined {
	if (!(output > 0) || firstDeltaAt === undefined || lastDeltaAt === undefined) return undefined;
	const seconds = (lastDeltaAt - firstDeltaAt) / 1000;
	return seconds > 0 ? output / seconds : undefined;
}
