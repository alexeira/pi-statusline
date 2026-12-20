import { execFile } from "node:child_process"
import { type AgyUsage, parseAgyUsage } from "./agy-usage.ts"
import { type CodexUsage, accountIdFromToken, parseCodexUsage } from "./codex-usage.ts"
import { type GoUsage, parseGoUsage } from "./opencode-usage.ts"
import { type VercelUsage, parseVercelUsage } from "./vercel-usage.ts"

function run(command: string, args: string[]): Promise<string | undefined> {
	const options = { timeout: 15_000, windowsHide: true }
	return new Promise((resolve) => {
		const done = (error: Error | null, stdout: string) => resolve(error ? undefined : stdout)
		if (process.platform === "win32") {
			execFile(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", command, ...args], options, done)
			return
		}
		execFile(command, args, options, done)
	})
}

export async function fetchAgyUsage(): Promise<AgyUsage | undefined> {
	const stdout = await run("agy", ["usage", "--json"])
	return stdout ? parseAgyUsage(stdout) : undefined
}

export async function fetchGoUsage(): Promise<GoUsage | undefined> {
	const stdout = await run("opencode", ["api", "GET", "/api/experimental/usage/limits"])
	return stdout ? parseGoUsage(stdout) : undefined
}

export async function fetchCodexUsage(token: string | undefined): Promise<CodexUsage | undefined> {
	if (!token) return undefined
	const accountId = accountIdFromToken(token)
	try {
		const response = await fetch("https://chatgpt.com/backend-api/wham/usage", {
			headers: {
				Authorization: `Bearer ${token}`,
				Accept: "application/json",
				...(accountId ? { "ChatGPT-Account-Id": accountId } : {}),
			},
			signal: AbortSignal.timeout(15_000),
		})
		return response.ok ? parseCodexUsage(await response.text()) : undefined
	} catch {
		return undefined
	}
}

export async function fetchVercelUsage(token: string | undefined): Promise<VercelUsage | undefined> {
	if (!token) return undefined
	try {
		const response = await fetch("https://ai-gateway.vercel.sh/v1/credits", {
			headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
			signal: AbortSignal.timeout(15_000),
		})
		return response.ok ? parseVercelUsage(await response.text()) : undefined
	} catch {
		return undefined
	}
}
