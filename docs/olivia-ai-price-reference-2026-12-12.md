# Olivia AI model lifecycle and pricing reference — 2026-12-12

Reviewed provider first-party docs on 2026-12-12. These are standard public USD list prices, not account-specific billing and not an active budget policy.

| Upstream model | Input / 1M | Output / 1M | Cache read / 1M | Source |
|---|---:|---:|---:|---|
| gpt-6-luna | $0.10 | $0.50 | $0.01 | https://developers.openai.com/api/docs/models/gpt-6-luna |
| claude-sonnet-5-5 | $2.00 | $10.00 | $0.10 | https://platform.claude.com/docs/en/about-claude/pricing |
| gemini-3.5-flash-lite | $0.30 | $2.50 | $0.03 | https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite |

Important adjustments:
- OpenAI: cache writes are $0.125 per 1M; over 272K input tokens, input/cache rates double and output is 1.5x for the entire call. Reasoning tokens are already part of billed completion tokens. See the model page. Standard direct API only.
- Claude: 5-minute and 1-hour cache writes cost $2.50 and $4.00 per 1M respectively; cache-read and cache-creation tokens are separate from base input. See https://platform.claude.com/docs/en/build-with-claude/prompt-caching.
- Gemini: output pricing includes thinking tokens; explicit cache storage has a separate hourly charge. Do not equate candidatesTokenCount with all billed output. See the price page and usage metadata documentation.
- Credits, free tiers, discounts, VAT, exchange rates, data residency and invoices are not modeled here. Do not automatically treat missing usage as zero. Store the applicable rate version with each estimate.

Lifecycle:
- Claude Sonnet 4.5 retired 2026-11-30; old Haiku versions retired earlier: https://platform.claude.com/docs/en/about-claude/model-deprecations
- Claude Sonnet 5.5 requires revised parameters and text-block parsing: https://platform.claude.com/docs/en/models/sonnet-5-5/migration-guide
- GPT-4o mini snapshot planned shutdown 2027-01-14: https://developers.openai.com/api/docs/deprecations
- Google routes the old Gemini 2.5 Flash endpoint to 3.5 Flash-Lite from 2026-12-01: https://ai.google.dev/gemini-api/docs/deprecations#gemini-2.5-flash-models
- The Olivia server preserves old inbound route names during deployment but records the current upstream model. Gemini remains opt-in.

Before activating a monetary limit: verify account model availability and invoice rates, handle missing/failed/pending usage, use conservative reservation bounds for simultaneous requests, snapshot verified exchange rates, and ensure the old reserve RPC cannot bypass the monetary policy. Never advertise an estimate as a guaranteed provider invoice cap.
