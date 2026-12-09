<div align="center">

# Prova

**A Turkish communication-skills coach**

Rehearse a difficult conversation out loud with an AI character before you face a real person;<br>
then get a report card where every score is backed by a sentence you actually said.

[Türkçe](README.md) · **English**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)
![React 19](https://img.shields.io/badge/React-19-149eca)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Node 22.13+](https://img.shields.io/badge/Node-22.13%2B-417e38)
![Tests](https://img.shields.io/badge/tests-573%20unit%2Fintegration%20%2B%20Playwright-brightgreen)

<img src="docs/screenshots/anasayfa.webp" alt="Prova home page: a ring of scenario characters" width="900">

</div>

---

> The app's interface and all scenarios are in **Turkish**; it is built for Turkish speakers. Screenshot labels are translated in the captions below.

## Contents

- [What is Prova?](#what-is-prova)
- [Screenshots](#screenshots)
- [Features](#features)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Privacy and security (KVKK)](#privacy-and-security-kvkk)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing) · [Team](#team) · [License](#license)

## What is Prova?

Breaking bad news to a patient's family, calming an angry customer, introducing yourself in a job interview… These conversations usually happen once, with no second take. Prova lets you rehearse them beforehand, **out loud and in Turkish**.

1. **Pick a scenario**, or describe your upcoming conversation and let the AI write it.
2. **Talk.** The character reacts emotionally: gets worried, cries, gets angry, calms down. It notices when you interrupt.
3. **Get your report card.** Each step shows the exact sentence you said and when; a step with no evidence gets no score. Speaking rate, pauses, filler words and interruptions are measured by **code**, not by the language model.
4. **An instructor approves it.** The final word always belongs to the instructor.

Who it's for: medical and nursing students, customer-service agents, sales teams, job seekers, and anyone preparing for a hard conversation.

> Built for the IZUVERSE 2026 hackathon.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/vaka.webp" alt="Case page"><br><sub><b>Case page:</b> the situation, your role, the other person (female or male) and rehearsal settings.</sub></td>
    <td width="50%"><img src="docs/screenshots/prova.webp" alt="Live rehearsal"><br><sub><b>Live rehearsal:</b> the character's emotion and mood line update every turn; the transcript streams live.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/karne.webp" alt="Report card summary"><br><sub><b>Report card:</b> rate yourself first, then compare with the card's score. Summary plus a sentence to try next time.</sub></td>
    <td><img src="docs/screenshots/karne-detay.webp" alt="Report card details"><br><sub><b>Metrics:</b> SPIKES steps with quotes, mood curve, speaking rate, filler words, Turkish usage.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/senaryo-olustur.webp" alt="Create your own scenario"><br><sub><b>Your own scenario:</b> describe the upcoming conversation and the AI writes the other person.</sub></td>
    <td><img src="docs/screenshots/antrenor.webp" alt="Personal trainer"><br><sub><b>Trainer:</b> a personal study plan built from your past report cards.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/egitmen-inceleme.webp" alt="Instructor review"><br><sub><b>Instructor review:</b> the instructor corrects each step's verdict and approves the card.</sub></td>
    <td><img src="docs/screenshots/anasayfa-koyu.webp" alt="Dark theme"><br><sub>There is also a <b>dark theme</b>; the choice is remembered in the browser.</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/mobil-vaka.webp" alt="Phone view" width="260"><br><sub>Single column on phones, no horizontal scrolling.</sub></p>

## Features

### Three rehearsal modes, 10 built-in scenarios

| Mode | What you rehearse | Report framework |
|---|---|---|
| **Difficult Conversation** (*Zor Konuşma*) | Breaking bad news, calming someone angry or upset | SPIKES (6 steps) |
| **Interview & Presentation** (*Mülakat ve Sunum*) | Self-introduction, STAR project stories, CV-based interview | STAR / talk structure |
| **Sales** (*Satış*) | Needs discovery, objection handling, closing, negotiation | 5 sales steps |

| Scenario | Mode | Length |
|---|---|---|
| Father in intensive care | Difficult Conversation | 10 min |
| Postponed surgery | Difficult Conversation | 8 min |
| News at the holiday dinner table | Difficult Conversation | 8 min |
| Telling a customer about a delay (phone) | Difficult Conversation | 6 min |
| Introduce yourself | Interview & Presentation | 10 min |
| A project you struggled with | Interview & Presentation | 8 min |
| Interview based on your CV | Interview & Presentation | 12 min |
| Fleet-management software (B2B) | Sales | 10 min |
| First sales call by phone | Sales | 6 min |
| Haggling with a car dealer | Sales | 8 min |

Each scenario gives the character hidden facts, questions to ask in order, and emotional triggers. The other person can be female or male; each comes with their own voice and 7 emotion portraits (calm, worried, sad, crying, angry, shocked, relieved).

### During the rehearsal
- **Voice or text:** speak into the microphone or type. If the speech service fails, it falls back to text mode.
- **Natural interruptions:** you can cut in while the character is speaking; this is measured as an interruption.
- **Confirm before sending:** fix what speech recognition heard before it reaches the character. You can also correct a misheard sentence afterwards; the report shows the original too.
- **Live coach (optional):** suggests the next step and an example sentence in the moment.
- **Eye contact (optional):** with the camera on, MediaPipe measures it in the browser; video never leaves the device.

### Report card
Framework steps (SPIKES / STAR / sales) must be backed by **the user's own sentences**. On top of that, code measures:

| Metric | What it tells you |
|---|---|
| Speaking rate | Words per minute; target 90–130 for difficult conversations, 110–150 for presentations and sales |
| Long pauses | Silences over 2 seconds |
| Filler words | "ııı", "şey", "yani"… per minute, with a timeline |
| Interruptions | How often you cut in while the character was speaking |
| Silence tolerance | How long you waited after the character cried, grew sad or went into shock |
| Medical jargon | Technical terms said to a patient's relative |
| Monotony | Pitch variety of your voice |
| Eye contact | Share of time looking at the screen, if the camera is on |
| Turkish usage | Corporate-English jargon (*plaza dili*) → Turkish equivalent, formal/informal "you" consistency, Hanım/Bey address, courtesy phrases |

The card also offers "you could have said it like this" suggestions. It can be downloaded as a PDF; the transcript can be saved as PDF, Word or plain text.

### Your own scenario
Describe the upcoming conversation in a few sentences; the AI writes the other person, their concerns and the questions they will ask. Six kinds are supported: difficult conversations in healthcare, at work and in daily life, sales, persuasion and negotiation, and job interviews. The scenario is only visible on the device that created it.

### Trainer
Finds your strengths and weaknesses across past report cards and suggests what to focus on and which scenario to try next. Only aggregate numbers are sent to the language model; conversation text is not.

### Instructor
- Sees every rehearsal; cards awaiting approval are listed first.
- Corrects the AI's verdict on each step and approves the card.
- Generates their own scenarios, has a simulated student try them out, and publishes them after approval.

### Phone bot (experimental)
Connects to a PBX extension over WebRTC (JsSIP) and plays phone scenarios as a real phone call; "Call me" can dial the user. Requires a SIP PBX account.

## How it works

```mermaid
flowchart LR
  U[User<br/>voice / text] -->|live speech recognition| T[Transcript]
  T --> D[Director agent]
  D --> C[Character<br/>language model]
  T --> C
  C -->|line + emotion| V[Text-to-speech<br/>character voice]
  V --> U
  T --> M[Metrics<br/>measured in code]
  T --> E[Evaluator<br/>language model]
  E --> K[Evidence check<br/>code + verifier agent]
  M --> R[Report card]
  K --> R
  R --> I[Instructor approval]
```

**Evidence check:** When the evaluator marks a step as "done", it must quote the user. If the quote doesn't match one of the user's lines with at least 85% similarity, the step gets no score. An independent verifier agent then flags verdicts that are overstated or taken out of context.

**AI agents.** All are optional and can be turned off in `.env`. If an agent fails, the main flow continues without it.

| Agent | Role |
|---|---|
| Director | Steers the dramatic arc; runs in the background while the character speaks, adding no latency |
| Evidence verifier | Checks the report card against the transcript |
| Live coach | Gives short hints during the rehearsal; stays silent most turns |
| Trainer | Builds a personal study plan from report cards |
| Scenario writer | Turns a described situation into a schema-valid scenario |
| Instructor assistant | Drafts feedback and suggestions during approval; never saves anything itself |

**Architecture principles**
- All provider calls happen **on the server**; API keys never reach the browser. For live speech recognition the browser only gets a short-lived token.
- Providers sit behind a common interface with a fallback chain. If the main voice service fails, a same-gender backup voice takes over.
- Every provider has a `mock` implementation, so the app and the tests run without keys.

| Layer | Used |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Language model | OpenAI · Anthropic · Gemini (`LLM_PROVIDER`) |
| Speech → text | OpenAI Realtime (live), whisper-1 (word timestamps), Gemini Live, Freya |
| Text → speech | ElevenLabs · OpenAI TTS · Freya (`TTS_PROVIDER`) |
| Vision | MediaPipe Face Landmarker (in the browser) |
| Data | Node's built-in `node:sqlite`; content encrypted with AES-256-GCM |
| Validation | zod (all API inputs and model outputs) |
| Testing | Vitest, MSW, Playwright |

## Quick start

**Requirements:** Node.js **22.13 or newer** (for unflagged `node:sqlite`) and npm. Chrome or Edge is recommended for voice rehearsals.

### 1. Try it without keys (recommended first step)

No request goes to any external service. The character and the evaluator give canned answers, but the whole interface can be explored:

```bash
git clone https://github.com/fatihkadim/prova.git
cd prova
npm install
npm run dev:mock
```

Open <http://localhost:3000>. For a ready-made sample report card, click **Kayıtlı demo karnesi** (saved demo report) in the top bar.

### 2. With real providers

```bash
cp .env.example .env        # Windows: copy .env.example .env
npm run data-key            # generates the report encryption key into .env (never printed)
```

Fill in at least these in `.env`:

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | Character, evaluator, live and post-call speech recognition (default provider) |
| `TTS_PROVIDER` + its key | Character voice: `elevenlabs` (`ELEVENLABS_API_KEY`), `openai` or `freya` (`FREYA_API_KEY`) |
| `INSTRUCTOR_PASSWORD` | Instructor login password |

```bash
npm run dev
```

The dev server only listens on this machine (`127.0.0.1`). To try it from a phone, expose it on purpose: `npm run dev -- -H 0.0.0.0`. Browsers only grant microphone access on `localhost` or HTTPS.

## Configuration

Every variable is documented in [.env.example](.env.example) (comments in Turkish). Highlights:

| Group | Variables | Note |
|---|---|---|
| Language model | `LLM_PROVIDER`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `CHARACTER_MODEL`, `EVALUATOR_MODEL` | A fast model for the character, a strong one for the evaluator |
| Speech recognition | `LIVE_STT_PROVIDER`, `POSTCALL_STT_PROVIDER`, `GEMINI_API_KEY` | Live: `openai-realtime` · `gemini-live` · `freya-ws` · `mock` |
| Voice | `TTS_PROVIDER`, `ELEVENLABS_*`, `OPENAI_TTS_*`, `FREYA_*` | Per-character voice: `ELEVENLABS_VOICE_<NAME>` |
| Data | `DATA_ENCRYPTION_KEY`, `DB_PATH`, `RETENTION_DAYS` | If the key is lost, records cannot be decrypted |
| Access | `INSTRUCTOR_PASSWORD` | Changing it signs out every instructor session |
| Agents | `AGENT_DIRECTOR`, `AGENT_VERIFIER`, `AGENT_COACH`, `AGENT_TRAINER`, `AGENT_SCENARIO`, `AGENT_ASSISTANT` | Set to `0` to disable |
| Legal texts | `LEGAL_*` | Fill the `/kvkk`, `/gizlilik`, `/cerezler` pages; required before going live |
| Phone bot | `SANTRAL_*` | Only for the phone bot |
| Demo | `DEMO_REPLAY` | `1` → the ready-made `/report/demo` card |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server (pre-compiles routes on start) |
| `npm run dev:mock` | Keyless dev: every provider mocked, separate database |
| `npm run dev:all` | Next + WS proxy for Freya live speech recognition |
| `npm run build` / `npm start` | Production build and server |
| `npm run check` | typecheck + lint + unit/contract/integration tests (before every commit) |
| `npm run test:e2e` / `test:smoke` | Playwright end-to-end and smoke tests (`PW_CHANNEL=chrome` if Chrome is installed) |
| `npm run test:eval` | Evaluator and character tests (golden transcripts) |
| `npm run test:live` | Real-API smoke tests (needs keys, costs money) |
| `npm run test:coverage` | Coverage report |
| `npm run bench` | Provider benchmarks: latency, accuracy, cost → [docs/bench-results.md](docs/bench-results.md) |
| `npm run data-key` | Generates the encryption key into `.env` |
| `npm run db:migrate` | Moves legacy `data/sessions/*.json` records into the encrypted database |
| `npm run gen:demo` | Regenerates the `data/demo/demo.json` demo session |

## Tests

| Layer | What it covers | Where |
|---|---|---|
| Unit | Metrics, evidence check, masking, schemas | `tests/unit` |
| Contract | Provider response shapes (recorded samples) | `tests/contract` |
| Integration | API routes, consent and auth, rate limits, encryption (MSW, offline) | `tests/int` |
| Evaluator | Report verdicts on golden transcripts | `tests/eval` |
| End-to-end | Full flows in the browser, mobile layout | `tests/e2e` |
| Live | Smoke tests against real providers | `tests/live` |

## Project structure

```
app/               Pages and API routes (character, tts, transcribe, evaluate, sessions, …)
components/        UI components (SessionRunner: listen → character → voice → finish → report)
lib/
  agents/          Director, evidence verifier, coach, trainer, scenario writer, instructor assistant
  metrics/         Pure-function metrics and lexicons
  evidence.ts      Quote verification
  llm/ stt/ tts/   Provider interfaces and mock implementations
  prompts/         Character, evaluator and agent prompts
  scenarios/       Built-in scenarios (JSON) and schema
  privacy/         Consent, encryption, personal-data masking
  phone/           Phone bot (SIP/WebRTC)
server/            Freya WS proxy
scripts/           Dev, benchmark and maintenance scripts
public/            Character images, emotion clips, audio worklet
tests/             unit · contract · int · eval · e2e · live
```

## Privacy and security (KVKK)

KVKK is Turkey's personal data protection law, comparable to the GDPR.

| Measure | Where |
|---|---|
| Local database: a single SQLite file, no cloud | `lib/db.ts` |
| Report content encrypted with AES-256-GCM; plain columns hold only list metadata | `lib/storage.ts`, `lib/privacy/crypto.ts` |
| Privacy notice + two separate explicit consents (processing/storage, transfer abroad); no rehearsal without consent | `/onay`, `app/api/consent` |
| Only the device that made a report and instructors can see it (httpOnly device cookie, only its SHA-256 hash stored) | `lib/privacy/consent.ts` |
| Records are deleted after the retention period (`RETENTION_DAYS`, default 90 days); `secure_delete` on | `purgeExpired` |
| Delete a single report, or withdraw consent and delete everything | Report page, *Karnelerim* |
| Access log: who viewed, downloaded or approved which report, and when | `access_log` table |
| Turkish ID numbers, phone numbers, emails and IBANs are masked before reaching the model or storage | `lib/privacy/mask.ts` |
| Reports are saved with a server signature; forged evaluations are rejected | `app/api/evaluate`, `app/api/sessions` |
| Instructor role via a signed httpOnly cookie; constant-time password check, wrong attempts are rate-limited | `lib/role-auth.ts`, `app/api/role` |
| Paid endpoints require consent and have per-device and global usage limits plus body-size limits | `lib/guard.ts` |
| Raw audio is never written to the server; camera video never leaves the browser | — |

All scenarios and characters are fictional; character portraits are AI-generated. No real patient data is used. Prova is a training tool; the final assessment belongs to the instructor.

**Reporting a vulnerability:** please use GitHub's **Security → Report a vulnerability** instead of a public issue.

## Deployment

> [!WARNING]
> On an internet-facing server use **only** `npm run build` followed by `npm start`; never `npm run dev` or `npm run dev:mock`. In development mode the instructor login has no password, and `dev:mock` uses a fixed, publicly known encryption key.

- Set `DATA_ENCRYPTION_KEY` (`npm run data-key`) and a strong `INSTRUCTOR_PASSWORD`. Changing the password signs out all existing instructor sessions.
- Fill in the `LEGAL_*` fields; empty ones show up as yellow placeholders on the legal pages. Details (Turkish): [docs/kvkk-uyum-kontrol-listesi.md](docs/kvkk-uyum-kontrol-listesi.md).
- Serve the app behind HTTPS. The reverse proxy in front (nginx, Caddy, etc.) must set the `X-Forwarded-For` header itself.
- Rate limits are kept in memory; the app is designed for a single server.
- Back up the `data/` folder and keep `.env` somewhere safe.
- `server/ws-proxy.ts` (Freya live speech recognition) only listens on `127.0.0.1`; don't expose it to the internet.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `node:sqlite` not found / error on start | Install Node 22.13 or newer (`node -v`) |
| "DATA_ENCRYPTION_KEY tanımlı değil" (key not set) | Run `npm run data-key` and restart the server |
| No microphone prompt | Open the page over `localhost` or HTTPS; check the browser's site permissions |
| "Eğitmen girişi kapalı" (instructor login disabled) | In production `INSTRUCTOR_PASSWORD` must be set |
| No character voice | Check `TTS_PROVIDER` and its key; the server log names the failing provider |
| Can't open it from a phone | The dev server listens locally only: `npm run dev -- -H 0.0.0.0` |

## Contributing

1. Work on a separate branch.
2. `npm run check` must pass before committing.
3. API keys, `.env`, real personal data and voice recordings never go into the repo.
4. Open a pull request with a short description.

## Team

[fatihkadim](https://github.com/fatihkadim) · [Goktugelbir](https://github.com/Goktugelbir) · [GeneralBuSa](https://github.com/GeneralBuSa)

## License

The code is released under the [MIT License](LICENSE).

- Character portraits are synthetic images generated with OpenAI `gpt-image` and do not depict real people: [public/characters/KAYNAK.md](public/characters/KAYNAK.md).
- How the emotion clips were made: [public/clips/LICENSES.md](public/clips/LICENSES.md).
- Noto Sans fonts are under the SIL Open Font License: [assets/fonts/OFL.txt](assets/fonts/OFL.txt).
- The terms of the providers used (OpenAI, Anthropic, Google, ElevenLabs, Freya) apply separately.
