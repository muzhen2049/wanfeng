# Wanfeng · 晚风

> A softer way to say what you mean.

**A working AI practice studio for relationship communication and personal presence.**  
Learn the basics, ask for a second opinion on a reply, rehearse a hard conversation, and get practical grooming and outfit suggestions — all in one place.

<p>
  <a href="https://wanfeng-production.up.railway.app"><strong>🌐 Live site →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/muzhen2049/wanfeng/issues/1"><strong>💬 Feedback &amp; discussion →</strong></a>
  &nbsp;·&nbsp;
  <a href="README.md">中文 README</a>
</p>

> **Public preview is open.** The invite field is pre-filled with **`WANFENG-2026`** — just enter a nickname to sign in.
>
> **Bring your own model key (BYOK).** AI features require your own DeepSeek API key, configured after login under **Model Settings**. Requests use your DeepSeek quota; the site owner's key is not used for visitors.

![Wanfeng — AI relationship communication and style diagnosis](docs/screenshots/social-preview.png)

## What is inside

| Module | What it does |
| --- | --- |
| **Relationship Advisor** | Share what they said and the context. It separates facts from guesses and suggests something you can actually send. Three tones, relationship profiles, and local browser OCR for chat screenshots. |
| **Immersive Practice** | Role-play with an AI persona, call for a hint when stuck, then review a five-dimension report with line-by-line rewrites, a simulated inner monologue and a next-practice plan. Also includes a seven-day branching story mode. |
| **Relationship Handbook** | 95 practical entries: 19 short lessons, 61 quick situation cards, 8 chat case studies and 7 daily exercises. |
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
- **AI:** BYOK (each user enters their own DeepSeek API key in Model Settings). Supports `deepseek-flash` (text + image for Style Diagnosis) and `deepseek-v4-pro` (text only), streaming SSE. Without a personal key, AI features stay in demo/prompt mode and never fall back to the owner's key.
- **Data:** built-in `node:sqlite` for accounts, conversations, profiles, progress and text-only style reports; Supabase for the handbook and Growth Library content
- **Other:** Tesseract.js for local OCR, a Railway persistent volume at `/app/data`, Playwright browser checks

## Privacy notes for Style Diagnosis

- Photos are resized in the browser and forwarded to the DeepSeek vision model only for the current analysis.
- The server does **not** write photos to its database, disk, logs or history. Only the text report and the structured measurements/preferences you entered are saved (up to 10 reports per user, individually deletable).
- The model is instructed not to score attractiveness, diagnose health conditions, infer protected traits, or recommend cosmetic surgery or extreme dieting.

See [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md) (Chinese) for prompts, limits and test evidence.

## Privacy notes for BYOK

- Each user saves their own DeepSeek key. It is verified against DeepSeek before saving, encrypted at rest with AES-256-GCM, and never returned in full — the API only exposes a masked hint such as `sk-…abcd`.
- The key is decrypted only per authenticated request to call the model for that user; it is not written to logs. It can be deleted at any time from Model Settings.
- `deepseek-flash` is recommended because it supports image input for Style Diagnosis; `deepseek-v4-pro` is text-only.
- The site's `AI_DAILY_LIMIT` (default 120/day) is only a local anti-abuse counter; it does not change your DeepSeek account quota or billing.
- See [docs/10-byok.md](docs/10-byok.md) (Chinese) for the full design and test evidence.

## Run locally

Requires **Node.js 22+**. The app uses the built-in `node:sqlite`, so no separate database is needed.

```bash
cd wanfeng
cp .env.example .env          # Windows: Copy-Item .env.example .env
# set WANFENG_INVITE_CODE and generate WANFENG_BYOK_SECRET (see env table)
npm ci
npm run build
npm start
# open http://localhost:8787
```

After starting, the app runs in demo mode until a user enters their own DeepSeek API key under **Model Settings**. The server's `DEEPSEEK_API_KEY` is no longer used as a shared key for user requests; the test script reads it only to configure a temporary BYOK test user.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `WANFENG_INVITE_CODE` | recommended | One or more invite codes, comma-separated (e.g. `private-code,WANFENG-2026`) |
| `WANFENG_PUBLIC_INVITE_CODE` | optional | Public code shown and pre-filled on the login page; must also appear in `WANFENG_INVITE_CODE` |
| `WANFENG_BYOK_SECRET` | required to save user keys | Master secret for AES-256-GCM encryption of user API keys; use at least 32 random characters. Rotating it invalidates saved user keys (users must re-enter them) |
| `DEEPSEEK_API_KEY` | tests / legacy only | **Not used for user requests**; `npm run test:api` reads it to save a temporary test user's own BYOK key |
| `DEEPSEEK_BASE_URL` | no | Fixed server-side endpoint, defaults to `https://api.deepseek.com` (user-supplied URLs are not accepted) |
| `DEEPSEEK_MODEL` | no | Legacy field; users pick `deepseek-flash` or `deepseek-v4-pro` in Model Settings |
| `DEEPSEEK_THINKING` | no | `disabled` by default for faster, cheaper replies |
| `PORT` | no | Defaults to `8787` |
| `WANFENG_DATA_DIR` | no | SQLite directory; `/app/data` in the container |
| `HANDBOOK_SUPABASE_KEY` | needed for handbook/growth content | Server-side Supabase secret key; never expose it to the browser |
| `AI_DAILY_LIMIT` | no | Local per-user anti-abuse counter (default 120/day); not your DeepSeek quota |

Never commit real API keys. `.env` is gitignored; `.env.example` contains only placeholders.

## Tests

`npm run test:api` covers public-code login, BYOK save/verify/masking, advisor SSE, practice, reports, handbook and the style endpoint basics. `npm run test:ui`, `npm run test:ocr`, `npm run test:growth` and `npm run test:story` provide browser-level checks. The vision pipeline is documented in [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md); BYOK is documented in [docs/10-byok.md](docs/10-byok.md).

## Status

- Live: <https://wanfeng-production.up.railway.app> (public invite code `WANFENG-2026`; AI features need your own DeepSeek key)
- Version: v0.2.0 · Railway volume `/app/data` · region `iad`
- Feedback & discussion: [issue #1](https://github.com/muzhen2049/wanfeng/issues/1)

If Wanfeng helps you, share it with someone who is working on communication, confidence or personal presence — and leave honest feedback after trying it. A star is nice; useful feedback matters more.
