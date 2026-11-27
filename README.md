# Model Fight Night

**Two models. One topic. Three rounds. One Otari endpoint.**

Model Fight Night is a debate arena built for the **Mozilla Otari — Developers Wilding Jam Sesh #1: Fight Night**. Two LLM personas step into the ring and debate a motion over three rounds — opening, rebuttal, closing — and a third model scores the fight on a judges' scorecard.

Every single call — both fighters and the judge — goes through **one Otari gateway endpoint with one API key**. The only thing that changes between corners is the model ID:

| Corner | Role | Model (via Otari) |
| --- | --- | --- |
| Crimson (red) | Argues FOR the motion | `alibaba/qwen3-235b-a22b-instruct-2507` |
| Azure (blue) | Argues AGAINST the motion | `deepseek/deepseek-v3.2` |
| The Judge | Scores rounds 10–9, declares the winner | `meta/llama-3.3-70b-instruct` |

Three model families — Alibaba, DeepSeek, Meta — behind a single OpenAI-compatible base URL (`https://api.otari.ai/api/v1`). That is exactly what Otari is for: swap the model, keep the code.

## Run it

```bash
# 1. Get a free API key at https://otari.ai (welcome credit included, no card needed)
# 2. Then:
OTARI_API_KEY=otk_... node server.mjs
# open http://localhost:4173
```

Zero dependencies — plain Node.js (>= 18). The server holds the key and proxies calls to Otari, so the key never reaches the browser.

Optional environment variables: `PORT`, `OTARI_BASE_URL`, `MODEL_A`, `MODEL_B`, `JUDGE_MODEL` — point the corners at any of the 350+ models in the Otari catalog without touching the code.

## How it works

1. Pick a motion (presets included, or type your own).
2. Crimson and Azure trade speeches for 3 rounds; each speech is one Otari chat completion with the running transcript as context.
3. The Judge model reads the full transcript and returns a round-by-round scorecard (10–9 system) plus a verdict.
4. The app totals the token usage Otari reports on every response — a full fight costs well under a cent on open-weight models.

## Files

- `server.mjs` — static file server + `/api/turn` proxy to the Otari gateway, `/api/config` for the current lineup.
- `index.html` — the whole arena UI (no build step).
- `test-fight.mjs` — headless end-to-end fight against the local server (`node test-fight.mjs`).

Built with [Otari by Mozilla AI](https://otari.ai) — the open-source AI gateway. Repository: https://github.com/mozilla-ai/otari
