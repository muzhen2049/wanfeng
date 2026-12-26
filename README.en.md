# Wanfeng · 晚风

> A softer way to say what you mean.

**A working AI practice studio for relationship communication and personal presence.**  
Learn the basics, ask for a second opinion on a reply, rehearse a hard conversation, and get practical grooming and outfit suggestions — all in one place.

<p>
  <a href="https://wanfeng-production.up.railway.app"><strong>🌐 Live site →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/muzhen2049/wanfeng/issues/1"><strong>💬 Request an invite / give feedback →</strong></a>
  &nbsp;·&nbsp;
  <a href="README.md">中文 README</a>
</p>

> The live site is **invite-only** for now to keep AI usage in check. To try it, leave a note in issue #1 and the author will reply with an invite code.

![Wanfeng — AI relationship communication and style diagnosis](docs/screenshots/social-preview.png)

## What is inside

| Module | What it does |
| --- | --- |
| **Relationship Advisor** | Share what they said and the context. It separates facts from guesses and suggests something you can actually send. Three tones, relationship profiles, and local browser OCR for chat screenshots. |
| **Immersive Practice** | Role-play with an AI persona, call for a hint when stuck, then review a five-dimension report with line-by-line rewrites, a simulated inner monologue and a next-practice plan. Also includes a seven-day branching story mode. |
| **Relationship Handbook** | 69 practical entries: 16 short lessons, 47 quick situation cards, 4 chat case studies and 2 daily exercises. |
| **Growth Library** | 209 practical articles across 12 top-level themes and 151 categories, with 260 sources and 207 image notes — grooming, skin care, hair, style, social presence and more. |
| **Style Diagnosis** | Upload a front-facing portrait and a full-body photo (optional). Get hair directions, eyebrow grooming, optional minimal makeup, silhouette/color advice and three complete outfit formulas. |
| **Memory** | Your profile, relationship notes and growth history carry into advisor conversations. |

**No PUA, manipulation or pressure tactics.** Wanfeng is about empathy, clear expression, honesty and boundaries. It is practice and communication guidance — not therapy or medical advice.

## Screenshots

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/02-home.png" alt="Home" /><br /><sub>Home</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/05-advisor-reply.png" alt="Advisor reply" /><br /><sub>Relationship Advisor</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/60-style-diagnosis.png" alt="Style diagnosis" /><br /><sub>Style Diagnosis</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/40-growth-overview.png" alt="Growth library" /><br /><sub>Growth Library</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/19-report-top.png" alt="Practice report" /><br /><sub>Practice Report</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/55-mobile-growth-home.png" alt="Mobile" /><br /><sub>Mobile layout</sub></td>
  </tr>
</table>

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, React Router, lucide-react
- **Backend:** Node.js 22, Express 4, TypeScript; one process serves both the API and production assets
- **AI:** DeepSeek Flash via an OpenAI-compatible API (streaming SSE; image input for Style Diagnosis). Without a key the app falls back to an explicit demo mode.
- **Data:** built-in `node:sqlite` for accounts, conversations, profiles, progress and text-only style reports; Supabase for the handbook and Growth Library content
- **Other:** Tesseract.js for local OCR, a Railway persistent volume at `/app/data`, Playwright browser checks

## Privacy notes for Style Diagnosis

- Photos are resized in the browser and forwarded to the DeepSeek vision model only for the current analysis.
- The server does **not** write photos to its database, disk, logs or history. Only the text report and the structured measurements/preferences you entered are saved (up to 10 reports per user, individually deletable).
- The model is instructed not to score attractiveness, diagnose health conditions, infer protected traits, or recommend cosmetic surgery or extreme dieting.

See [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md) (Chinese) for prompts, limits and test evidence.

## Run locally

Requires **Node.js 22+**. The app uses the built-in `node:sqlite`, so no separate database is needed.

```bash
cd wanfeng
cp .env.example .env          # Windows: Copy-Item .env.example .env
# set at least WANFENG_INVITE_CODE
npm ci
npm run build
npm start
# open http://localhost:8787
```

Without `DEEPSEEK_API_KEY`, everything still works in demo mode with built-in sample responses. Add the key to `.env` and restart to enable real streaming replies and reports.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `WANFENG_INVITE_CODE` | recommended | One or more invite codes, comma-separated |
| `DEEPSEEK_API_KEY` | no | Enables live AI and the vision features |
| `DEEPSEEK_BASE_URL` | no | Defaults to `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | no | Defaults to `deepseek-flash` |
| `DEEPSEEK_THINKING` | no | `disabled` by default for faster, cheaper replies |
| `PORT` | no | Defaults to `8787` |
| `WANFENG_DATA_DIR` | no | SQLite directory; `/app/data` in the container |
| `HANDBOOK_SUPABASE_KEY` | needed for handbook/growth content | Server-side Supabase secret key; never expose it to the browser |
| `AI_DAILY_LIMIT` | no | Per-user daily AI call cap (default 120) |

Never commit real API keys. `.env` is gitignored; `.env.example` contains only placeholders.

## Tests

`npm run test:api` covers auth, handbook, advisor SSE, practice, reports and the style endpoint basics. `npm run test:ui`, `npm run test:ocr`, `npm run test:growth` and `npm run test:story` provide browser-level checks. The vision pipeline and privacy checks are documented in [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md).

## Status

- Live: <https://wanfeng-production.up.railway.app> (invite-only)
- Version: v0.1.0 · Railway volume `/app/data` · region `iad`
- Feedback / invite requests: [issue #1](https://github.com/muzhen2049/wanfeng/issues/1)

If Wanfeng helps you, share it with someone who is working on communication, confidence or personal presence — and leave honest feedback after trying it. A star is nice; useful feedback matters more.
