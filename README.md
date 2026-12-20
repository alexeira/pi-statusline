# pi-statusline

Statusline for [Pi](https://pi.dev): model brand icon, context use, cache hit rate, speed, folder and git branch.

![Statusline for a claude-bridge session](docs/statusline.png)

The screenshot uses the Vesper theme, Paper Mono and a Nerd Font for the glyphs; the statusline takes its colors from your Pi theme.

## Install

```bash
pi install npm:@alexeira/pi-statusline
```

Not on npm yet? Install it straight from GitHub:

```bash
pi install git:github.com/alexeira/pi-statusline
```

Restart Pi. No configuration needed.

## Icons

![Brand icons](docs/icons.png)

The icon comes from your model's provider. Terminals that draw PNGs (Ghostty, Kitty, WezTerm, iTerm2) show the logo; the rest (Windows Terminal, tmux) show the glyph.

| Provider (id in `/model`) | Glyph |
| ------------------------- | ----- |
| `claude-bridge` | ⬢ |
| models `*claude*` (e.g. `anthropic`) | ✻ |
| `openai`, `openai-codex` | ⬡ |
| `xai`, models `*grok*` | 𝕏 |
| `agy`, `agy-*` | ∩ |
| `opencode`, `opencode-go` | ▣ |
| `vercel`, `vercel-ai-gateway` | ▲ |
| `google`, `google-vertex`, `google-ai-ultra`, models `*gemini*` | ✦ |
| `openrouter` | ⇄ |
| `deepseek`, models `*deepseek*` | ◆ |
| `moonshotai`, `moonshotai-cn`, `kimi-coding`, models `*kimi*` | ◐ |
| `qwen-token-plan*`, models `*qwen*` | ◇ |
| `zai`, `zai-coding-cn`, models `*glm*` | ◈ |
| `github-copilot` | ◉ |
| `groq` | ↯ |
| `ollama` | ☁ |
| `mistral`, models `*mistral*` | ▦ |
| `cerebras` | ◎ |
| `huggingface` | ☺ |
| `meta` | ∞ |
| `radius` | ◢ |
| anything else | ● |

A provider id wins over the model id: a Claude model through `openrouter` shows OpenRouter. Every brand has a logo PNG; the glyph is the fallback when the terminal cannot draw images. Logos come from [svgl.app](https://svgl.app) or the brand's own site, and belong to their owners.

### Give your provider an icon

Your provider isn't in the table? Add it in `~/.pi/agent/statusline.json`:

```json
{
  "brands": {
    "my-provider": { "glyph": "◆", "color": "#FF8800" }
  }
}
```

`my-provider` is the provider id in `/model` (`provider/model`). The key is the only thing you must get right; `glyph` replaces ●, `color` paints glyph and name (hex, or an array of hex for a gradient).

A PNG logo replaces the glyph where the terminal draws images:

```json
{
  "brands": {
    "my-provider": { "glyph": "◇", "logo": "~/Pictures/logo.png" }
  }
}
```

### All keys

Every key is optional.

| Key            | Default   | What it does |
| -------------- | --------- | ------------ |
| `icons`        | `"auto"`  | `"glyph"` forces glyphs even on terminals that draw PNGs |
| `glyphs.cache` | Nerd Font `` | Text or glyph before the cache hit rate |
| `glyphs.speed` | Nerd Font `󰓅` | Text or glyph before the tok/s |
| `brands.<id>`  | —         | `glyph`, `color`, `logo` for a provider |
| `usage`        | `[]`      | Quota meters to query: `"agy"`, `"opencode-go"`, `"openai-codex"`, `"vercel"` |

No Nerd Font? Plain text for cache and speed:

```json
{
  "glyphs": { "cache": "cache", "speed": "" }
}
```

Quota meters only work when you are signed in to those providers. Anthropic 5h/7d limits show up on their own when your provider sends the rate-limit headers.

`"vercel"` reads your Token Pass credit from `GET /v1/credits` with the same key the `vercel` provider uses: `pass $12.34` is what is left of the monthly pass (colored by how much of the monthly allowance is used) and `5h 31%` is the fixed 5-hour window on Token Pass. Token Pass Plus has no window, so only the remaining credit shows.

## Add a brand

PRs welcome, and icon requests are fine as an issue.

1. Add the brand in `lib/brand.ts` (`BUILTIN`) and its provider ids in `PROVIDERS`, plus a line in `test/brand.test.ts`.
2. Drop the SVG (from svgl.app or the brand's site) in `assets/logos/svg/` and run `scripts/make-icon.sh assets/logos/svg/<name>.svg <name>`. It needs `resvg` and `magick`, and writes a 64 px palette PNG.
3. `bun test`.

## Test

```bash
bun test
```
