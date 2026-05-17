# Primer — Architecture Design Spec

## What
Web app that generates 25-35 page consulting-grade industry primers as cited PDFs in <7 minutes. Target: mid-size consulting firm analysts. $79/mo Pro tier.

## Stack
| Layer | Choice | Rationale |
|-------|--------|-----------|
| Framework | Next.js 15 (App Router) | Full-stack, Vercel-native, solo-builder velocity |
| Hosting | Vercel | Zero-config deploys, edge network |
| DB + Auth | Supabase (Postgres + Auth + Realtime + RLS) | Single platform for data, auth, realtime progress |
| Orchestration | Inngest | Multi-step background jobs, step-level retry, parallel execution, free tier covers MVP |
| LLM | Claude Sonnet 4.6 via Anthropic SDK | Structured output (tool_use), prompt caching, consulting-grade prose |
| Research | Tavily (source discovery) + Perplexity Sonar (synthesis/validation) | Both from day 1 for citation density |
| PDF | Browserless.io (hosted Chrome) | Zero infra, real browser rendering, ~$0.01/page |
| Payments | Stripe (Checkout + Customer Portal + Webhooks) | Standard SaaS billing |
| Validation | Zod | Structured output schemas, quality gate validators |
| Styling | Tailwind CSS | Primer template components + marketing site |

## Pipeline Architecture (Inngest)

Single Inngest function `primer.generate` with 7 steps:

1. **Scope Clarification** — Claude parses user input, infers NAICS codes, returns structured scope object for user confirmation
2. **Research Planning** — Generates search queries per section (12 sections x 3-5 queries). Output: query plan with section mapping
3. **Source Gathering** — Tavily batch search (parallel per section) + Perplexity Sonar for synthesis queries. Sources stored with tier classification (1/2/3). Target: 60%+ Tier-1/2 sources
4. **Section Drafting** (parallel) — Claude drafts each of 12 sections with structured output. Zod schema enforces: action titles (conclusion-stated), inline citations per claim, MECE structure
5. **Market Sizing Triangulation** — Dedicated step: top-down estimate + bottom-up estimate + reconciliation if gap >25%. Uses sources from Step 3
6. **Assembly + Quality Check** — Merge sections, validate: citation density >=85%, action title compliance >=90%, source tier mix >=60% T1/T2. If fails → targeted section regen (reflection loop, max 2 retries)
7. **Render** — Populate HTML template → Browserless.io PDF → store in Supabase Storage. Generate both HTML (in-app view) and PDF (download)

### Performance Targets
- p50: 4-7 minutes
- p95: 12 minutes (allows 1 stage retry + research API timeouts)
- Completion rate: >95%

### Cost Budget Per Primer
- Claude API: ~$0.60-0.80 (12 section drafts + planning + quality check, with prompt caching)
- Tavily: ~$0.15-0.25 (30-50 searches at $0.005/search)
- Perplexity: ~$0.20-0.30 (10-15 queries at $0.02/query)
- Browserless: ~$0.25-0.35 (25-35 pages)
- **Total: ~$1.20-1.70** (within $1.50 target, optimize via caching)

## Data Model

```
users (Supabase Auth managed)
  - id, email, created_at

subscriptions
  - id, user_id (FK), stripe_customer_id, stripe_subscription_id
  - plan (free|starter|pro), status, current_period_end
  - primers_used_this_period, primers_limit

primers
  - id, user_id (FK), status (draft|generating|complete|failed)
  - title, industry, geography, scope_notes
  - naics_codes[], sub_segments[]
  - html_url, pdf_url
  - created_at, completed_at, generation_duration_ms

primer_sections
  - id, primer_id (FK), section_number (1-12)
  - section_type (enum: exec_summary, market_sizing, porters, value_chain, etc.)
  - title (action title), content (markdown), draft_version
  - citation_count, quality_score

sources
  - id, url, title, publisher, published_date
  - tier (1|2|3), content_extract, fetch_method (tavily|perplexity|user_upload)
  - created_at

primer_sources (junction)
  - primer_id, source_id, section_number, claim_text, footnote_number

generations
  - id, primer_id (FK), inngest_run_id
  - current_stage (1-7), stage_statuses (jsonb)
  - started_at, completed_at, error_log
  - cost_breakdown (jsonb: {claude, tavily, perplexity, browserless})
```

## 12-Section Consulting Spine

1. Executive Summary
2. Industry Definition & Scope
3. Market Sizing (triangulated)
4. Market Growth & Drivers
5. Value Chain Map
6. Porter's Five Forces
7. Competitive Landscape
8. Key Player Profiles (top 5-8)
9. M&A Activity & Deal Flow
10. Regulatory Environment
11. Technology & Disruption
12. Outlook & Strategic Implications

## Client Architecture

```
/app
├── (marketing)/        — landing, sample primers, pricing page
│   ├── page.tsx        — hero + CTA
│   ├── samples/        — public primer gallery (SEO)
│   └── pricing/
├── (auth)/             — login, signup
│   ├── login/
│   ├── signup/
│   └── onboarding/     — scope wizard (first-time)
├── (dashboard)/        — authenticated
│   ├── page.tsx        — primer library with search/filter
│   ├── new/            — new primer wizard (3-step → 1-step for repeat)
│   ├── [primerId]/     — primer detail view (HTML) + download
│   └── status/[id]/    — real-time generation progress
├── (admin)/            — founder only
│   └── page.tsx        — user list, volume, error rate, COGS
└── api/
    ├── inngest/        — Inngest serve endpoint
    ├── webhooks/stripe — Stripe webhook handler
    └── primers/        — primer CRUD, generation trigger
```

## Real-Time Progress

1. Inngest step completes → updates `generations` row via Supabase server client
2. Client subscribes to `generations` table changes via Supabase Realtime
3. UI renders 7-stage progress bar, expanding detail on current stage
4. Stage 4 (section drafting) shows per-section progress (12 sub-items)

## Quality Gates (automated in Stage 6)

- Citation density: >=85% of substantive claims have footnote
- Action title compliance: >=90% titles are conclusion-stated (regex + Claude validation)
- Market sizing triangulation: both top-down and bottom-up present with reconciliation
- Source tier mix: >=60% Tier-1/2 sources
- Failure → targeted regen of offending sections (max 2 retries before marking for manual review)

## Key Decisions

- **No LangChain/agent frameworks** — deterministic pipeline with Zod + Inngest is simpler and more debuggable
- **No vector DB** — sources fetched fresh per primer, no RAG pattern needed
- **Reflection loop limited to 2 retries** — prevents runaway costs, flags for human review
- **HTML-first rendering** — validate layout before adding PDF, template reusable for web view
- **Prompt caching** — reuse system prompts across sections to reduce Claude costs by ~40%

## Risks

1. **COGS variance** — research-heavy sectors may exceed $1.50. Mitigation: cache common sector data, optimize query count
2. **Inngest cold starts** — first invocation after idle may add 2-3s. Acceptable for 7-min total pipeline
3. **Browserless rate limits** — free tier is 1000 sessions/mo. Need paid plan (~$20/mo) at ~100 primers/month
4. **Citation hallucination** — Claude may cite sources that don't support claims. Mitigation: Stage 6 spot-checks via source re-fetch
5. **Vercel function timeout** — Inngest steps individually short (<30s each except research), well within Vercel limits
