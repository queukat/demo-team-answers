# Team Answers

[![Live Demo](https://img.shields.io/badge/Live%20Demo-yar--team--answers.pages.dev-F38020?style=flat-square&logo=cloudflarepages&logoColor=white)](https://yar-team-answers.pages.dev/)
[![Runtime](https://img.shields.io/badge/JavaScript-Vanilla%20ES-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](app.js)
[![Tests](https://img.shields.io/badge/Tests-4%20passing-2EA043?style=flat-square&logo=node.js&logoColor=white)](app.test.cjs)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-0969DA?style=flat-square)](#run-locally)
[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-purple?style=flat-square)](LICENSE)

A permission-aware enterprise knowledge and retrieval prototype across **Notion**, **Google Drive**, and **Slack** that enforces role-based access control, excludes superseded advice, and escalates missing facts instead of hallucinating.

**[Try the Live Demo](https://yar-team-answers.pages.dev/)**

## Why This Exists

Enterprise Q&A assistants fail in predictable ways when deployed over shared company knowledge:
1. **Permission leaks:** Naive RAG indexes all documents together and surfaces restricted customer contracts or private terms to unauthorized roles (e.g., Sales seeing Customer Success-only contracts).
2. **Stale guidance:** Old Slack threads contradict updated handbook policies, causing employees to quote outdated terms.
3. **Confident hallucinations:** When a fact (such as a verified hosting region) is missing from the corpus, models tend to guess instead of flagging the knowledge gap.

This prototype demonstrates pre-answer role filtering, supersession rules, source-cited answers, and honest gap escalation tracked in real pilot metrics.

## Architecture & Key Features

```mermaid
flowchart LR
    Query["Employee Question + Role"] --> RBAC["Pre-Answer Access Filter (Sales vs CS)"]
    RBAC --> Freshness["Freshness & Supersession Check"]
    Freshness -->|"Grounded match"| Answer["Cited Answer + Source Provenance"]
    Freshness -->|"No verified fact"| Escalate["Log Security Review + Pilot Blocker"]
```

- **Role-Based Access Control (RBAC):** Filters synthetic enterprise documents by employee role before answer synthesis. Restricted customer contracts are hidden from *Sales* and only revealed when switching to *Customer Success*.
- **Supersession & Freshness Filtering:** Automatically excludes outdated guidance (e.g., an older 30-day return-window Slack message) in favor of the current policy document (14-day window).
- **Honest Gap Escalation:** When a verified fact (such as hosting region) does not exist in any permitted source, the system refuses to guess and logs a Security review request surfaced in pilot metrics.
- **Evidence Provenance & Pilot Metrics:** Tracks approved answers, pending reviews, and deployment blockers based solely on real user actions without fabricated ROI numbers.

## Walkthrough

1. **Access rights:** Ask as **Sales** — only general policy is visible. Click **Try as Customer Success** to re-run with contract access, inspect the critical-incident SLA commitment, and approve with source ID provenance.
2. **Old advice:** The current handbook specifies 14 days for a recent order while an older Slack thread mentions 30 days. Verify that the superseded advice is excluded and approve to update pilot results.
3. **Missing fact:** No verified hosting region exists in the knowledge base. Log a Security review request and observe the blocker tracked in the pilot summary.

## Run Locally

No build step or `npm install` is required.

```sh
# Option 1: Open index.html directly in your browser
# Option 2: Serve statically (recommended)
npx serve .
```

## Verification

```sh
node --test app.test.cjs
```

4 behavior tests verify role-based contract restriction, superseded-message exclusion, missing-fact escalation with evidence, and idempotent approvals/independent resets.

## Project Structure

- [`index.html`](index.html) — Interactive Q&A and pilot metrics UI
- [`app.js`](app.js) — Access-control filtering, freshness rules, sample corpus, and state management
- [`app.test.cjs`](app.test.cjs) — Node.js built-in test suite
- [`assets/`](assets/) — Local SVG icons for Notion, Google Drive, and Slack (Simple Icons 11.15.0)
- [`styles.css`](styles.css) — Layout and responsive styling
- [`functions/_middleware.js`](functions/_middleware.js) — Cloudflare Pages middleware
- [`wrangler.toml`](wrangler.toml) — Cloudflare Pages configuration

## License

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
