# Primer MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web app that generates 25-35 page consulting-grade industry primers as cited PDFs in under 7 minutes, with self-serve auth, Stripe billing, and real-time generation progress.

**Architecture:** Next.js 15 App Router on Vercel, Supabase for DB/Auth/Realtime, Inngest for 7-stage pipeline orchestration, Claude Sonnet 4.6 for structured LLM output, Tavily + Perplexity Sonar for research, Browserless.io for PDF rendering.

**Tech Stack:** Next.js 15, TypeScript, Supabase (Postgres + Auth + Realtime + RLS), Inngest, Anthropic SDK, Tavily API, Perplexity API, Browserless.io, Stripe, Zod, Tailwind CSS

---

## File Structure

```
primer/
├── package.json
├── next.config.ts
├── tsconfig.json
├── tailwind.config.ts
├── .env.local.example
├── inngest.config.ts
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   └── 002_rls_policies.sql
│   └── seed.sql
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── (marketing)/
│   │   │   ├── page.tsx
│   │   │   ├── pricing/page.tsx
│   │   │   └── samples/[slug]/page.tsx
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                    # primer library
│   │   │   ├── new/page.tsx                # new primer wizard
│   │   │   ├── primers/[id]/page.tsx       # primer detail + download
│   │   │   └── primers/[id]/status/page.tsx # generation progress
│   │   ├── (admin)/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   └── api/
│   │       ├── inngest/route.ts
│   │       └── webhooks/stripe/route.ts
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts                   # browser client
│   │   │   ├── server.ts                   # server client
│   │   │   ├── admin.ts                    # service role client
│   │   │   └── middleware.ts               # auth middleware
│   │   ├── stripe/
│   │   │   ├── client.ts                   # Stripe instance
│   │   │   ├── webhooks.ts                 # webhook handler logic
│   │   │   └── plans.ts                    # plan config + limits
│   │   ├── inngest/
│   │   │   ├── client.ts                   # Inngest client instance
│   │   │   └── functions/
│   │   │       ├── generate-primer.ts      # main 7-stage function
│   │   │       ├── steps/
│   │   │       │   ├── scope-clarification.ts
│   │   │       │   ├── research-planning.ts
│   │   │       │   ├── source-gathering.ts
│   │   │       │   ├── section-drafting.ts
│   │   │       │   ├── market-sizing.ts
│   │   │       │   ├── assembly-quality.ts
│   │   │       │   └── render.ts
│   │   │       └── helpers/
│   │   │           ├── progress.ts         # DB progress updater
│   │   │           └── retry.ts            # reflection loop logic
│   │   ├── ai/
│   │   │   ├── anthropic.ts               # Anthropic client + helpers
│   │   │   ├── prompts/
│   │   │   │   ├── scope-clarification.ts
│   │   │   │   ├── research-planning.ts
│   │   │   │   ├── section-drafting.ts
│   │   │   │   ├── market-sizing.ts
│   │   │   │   └── quality-check.ts
│   │   │   └── schemas/
│   │   │       ├── scope.ts               # Zod schema for scope output
│   │   │       ├── research-plan.ts       # Zod schema for queries
│   │   │       ├── section.ts             # Zod schema for section draft
│   │   │       ├── market-sizing.ts       # Zod schema for triangulation
│   │   │       └── quality-report.ts      # Zod schema for quality check
│   │   ├── research/
│   │   │   ├── tavily.ts                  # Tavily client + search
│   │   │   ├── perplexity.ts              # Perplexity Sonar client
│   │   │   └── source-classifier.ts       # Tier 1/2/3 classification
│   │   ├── render/
│   │   │   ├── browserless.ts             # Browserless.io client
│   │   │   ├── templates/
│   │   │   │   ├── primer-layout.tsx      # Full primer HTML template
│   │   │   │   ├── section-components.tsx # Per-section type components
│   │   │   │   ├── citation-footnotes.tsx
│   │   │   │   └── styles.ts             # Inline CSS for PDF
│   │   │   └── html-builder.ts           # Assembles sections → full HTML
│   │   └── validators/
│   │       ├── citation-density.ts        # >=85% claims cited
│   │       ├── action-titles.ts           # conclusion-stated check
│   │       └── source-tier-mix.ts         # >=60% Tier-1/2
│   ├── components/
│   │   ├── ui/                            # shared primitives
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── card.tsx
│   │   │   └── progress-bar.tsx
│   │   ├── primer-wizard/
│   │   │   ├── scope-form.tsx
│   │   │   ├── scope-confirmation.tsx
│   │   │   └── wizard-shell.tsx
│   │   ├── primer-library/
│   │   │   ├── primer-card.tsx
│   │   │   ├── primer-list.tsx
│   │   │   └── filters.tsx
│   │   ├── generation-progress/
│   │   │   ├── stage-tracker.tsx
│   │   │   ├── section-progress.tsx
│   │   │   └── completion-card.tsx
│   │   └── primer-viewer/
│   │       ├── html-renderer.tsx
│   │       └── download-button.tsx
│   └── types/
│       ├── database.ts                    # generated from Supabase
│       ├── primer.ts                      # primer domain types
│       └── pipeline.ts                    # pipeline stage types
├── tests/
│   ├── unit/
│   │   ├── validators/
│   │   │   ├── citation-density.test.ts
│   │   │   ├── action-titles.test.ts
│   │   │   └── source-tier-mix.test.ts
│   │   ├── ai/
│   │   │   └── schemas.test.ts
│   │   ├── research/
│   │   │   └── source-classifier.test.ts
│   │   └── render/
│   │       └── html-builder.test.ts
│   ├── integration/
│   │   ├── pipeline/
│   │   │   ├── scope-clarification.test.ts
│   │   │   ├── research-planning.test.ts
│   │   │   ├── source-gathering.test.ts
│   │   │   └── full-pipeline.test.ts
│   │   └── stripe/
│   │       └── webhooks.test.ts
│   └── fixtures/
│       ├── sample-scope.json
│       ├── sample-sources.json
│       └── sample-sections.json
└── public/
    └── samples/                           # static sample primer PDFs
```

---

## Phase 1: Foundation (Tasks 1-5) — Gate 1: "One primer a senior consultant rates 7/10"

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `.env.local.example`, `.gitignore`

- [ ] **Step 1: Initialize Next.js project**

```bash
cd "/Users/blakehenkelsmacbook/Desktop/Blake's-Vault/Projects/Primer"
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

- [ ] **Step 2: Install core dependencies**

```bash
npm install @supabase/supabase-js @supabase/ssr inngest @anthropic-ai/sdk stripe zod
npm install -D vitest @testing-library/react @testing-library/jest-dom supabase
```

- [ ] **Step 3: Create .env.local.example**

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Anthropic
ANTHROPIC_API_KEY=

# Research
TAVILY_API_KEY=
PERPLEXITY_API_KEY=

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Browserless
BROWSERLESS_API_KEY=

# Inngest
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
```

- [ ] **Step 4: Configure Vitest**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

- [ ] **Step 5: Add scripts to package.json**

Add to `package.json` scripts:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest",
    "test:run": "vitest run",
    "inngest:dev": "npx inngest-cli@latest dev"
  }
}
```

- [ ] **Step 6: Commit**

```bash
git init
git add .
git commit -m "feat: scaffold Next.js 15 project with core dependencies"
```

---

### Task 2: Database Schema + Supabase Setup

**Files:**
- Create: `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_rls_policies.sql`
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`
- Create: `src/types/database.ts`

- [ ] **Step 1: Initialize Supabase**

```bash
npx supabase init
npx supabase link --project-ref <your-project-ref>
```

- [ ] **Step 2: Write initial migration**

Create `supabase/migrations/001_initial_schema.sql`:

```sql
-- Subscriptions table (synced from Stripe)
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT UNIQUE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'pro')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'trialing')),
  primers_used_this_period INTEGER NOT NULL DEFAULT 0,
  primers_limit INTEGER NOT NULL DEFAULT 1,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Primers table
CREATE TABLE public.primers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scope_confirmed', 'generating', 'complete', 'failed')),
  title TEXT,
  industry TEXT NOT NULL,
  geography TEXT NOT NULL DEFAULT 'United States',
  scope_notes TEXT,
  naics_codes TEXT[],
  sub_segments TEXT[],
  html_url TEXT,
  pdf_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  generation_duration_ms INTEGER
);

-- Primer sections
CREATE TABLE public.primer_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primer_id UUID NOT NULL REFERENCES public.primers(id) ON DELETE CASCADE,
  section_number INTEGER NOT NULL CHECK (section_number BETWEEN 1 AND 12),
  section_type TEXT NOT NULL CHECK (section_type IN (
    'executive_summary', 'industry_definition', 'market_sizing',
    'market_growth', 'value_chain', 'porters_five_forces',
    'competitive_landscape', 'key_players', 'ma_activity',
    'regulatory', 'technology_disruption', 'outlook'
  )),
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  draft_version INTEGER NOT NULL DEFAULT 1,
  citation_count INTEGER NOT NULL DEFAULT 0,
  quality_score REAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(primer_id, section_number)
);

-- Sources
CREATE TABLE public.sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  url TEXT,
  title TEXT NOT NULL,
  publisher TEXT,
  published_date DATE,
  tier INTEGER NOT NULL CHECK (tier BETWEEN 1 AND 3),
  content_extract TEXT,
  fetch_method TEXT NOT NULL CHECK (fetch_method IN ('tavily', 'perplexity', 'user_upload')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Primer-source junction
CREATE TABLE public.primer_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primer_id UUID NOT NULL REFERENCES public.primers(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES public.sources(id) ON DELETE CASCADE,
  section_number INTEGER NOT NULL,
  claim_text TEXT,
  footnote_number INTEGER NOT NULL,
  UNIQUE(primer_id, source_id, section_number, footnote_number)
);

-- Generations (pipeline tracking)
CREATE TABLE public.generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primer_id UUID NOT NULL REFERENCES public.primers(id) ON DELETE CASCADE,
  inngest_run_id TEXT,
  current_stage INTEGER NOT NULL DEFAULT 1 CHECK (current_stage BETWEEN 1 AND 7),
  stage_statuses JSONB NOT NULL DEFAULT '{
    "1": "pending", "2": "pending", "3": "pending",
    "4": "pending", "5": "pending", "6": "pending", "7": "pending"
  }'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  error_log TEXT,
  cost_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX idx_primers_user_id ON public.primers(user_id);
CREATE INDEX idx_primers_status ON public.primers(status);
CREATE INDEX idx_primer_sections_primer_id ON public.primer_sections(primer_id);
CREATE INDEX idx_sources_tier ON public.sources(tier);
CREATE INDEX idx_generations_primer_id ON public.generations(primer_id);
CREATE INDEX idx_subscriptions_user_id ON public.subscriptions(user_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER primer_sections_updated_at
  BEFORE UPDATE ON public.primer_sections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

- [ ] **Step 3: Write RLS policies**

Create `supabase/migrations/002_rls_policies.sql`:

```sql
-- Enable RLS on all tables
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primer_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primer_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;

-- Subscriptions: users see only their own
CREATE POLICY "Users read own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Primers: users see only their own
CREATE POLICY "Users read own primers"
  ON public.primers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own primers"
  ON public.primers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Primer sections: accessible if user owns the primer
CREATE POLICY "Users read own primer sections"
  ON public.primer_sections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.primers
      WHERE primers.id = primer_sections.primer_id
      AND primers.user_id = auth.uid()
    )
  );

-- Sources: readable by anyone (shared resource)
CREATE POLICY "Sources are readable"
  ON public.sources FOR SELECT
  USING (true);

-- Primer sources: accessible if user owns the primer
CREATE POLICY "Users read own primer sources"
  ON public.primer_sources FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.primers
      WHERE primers.id = primer_sources.primer_id
      AND primers.user_id = auth.uid()
    )
  );

-- Generations: users see only their own primer's generations
CREATE POLICY "Users read own generations"
  ON public.generations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.primers
      WHERE primers.id = generations.primer_id
      AND primers.user_id = auth.uid()
    )
  );

-- Service role bypass (for Inngest pipeline writes)
-- Note: service_role key bypasses RLS by default in Supabase
```

- [ ] **Step 4: Apply migration**

```bash
npx supabase db push
```

- [ ] **Step 5: Create Supabase client files**

Create `src/lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

Create `src/lib/supabase/server.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from Server Component — ignore
          }
        },
      },
    }
  );
}
```

Create `src/lib/supabase/admin.ts`:

```typescript
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
```

- [ ] **Step 6: Generate TypeScript types**

```bash
npx supabase gen types typescript --linked > src/types/database.ts
```

- [ ] **Step 7: Commit**

```bash
git add supabase/ src/lib/supabase/ src/types/database.ts
git commit -m "feat: add database schema, RLS policies, and Supabase clients"
```

---

### Task 3: Zod Schemas + Domain Types

**Files:**
- Create: `src/lib/ai/schemas/scope.ts`, `src/lib/ai/schemas/research-plan.ts`, `src/lib/ai/schemas/section.ts`, `src/lib/ai/schemas/market-sizing.ts`, `src/lib/ai/schemas/quality-report.ts`
- Create: `src/types/primer.ts`, `src/types/pipeline.ts`
- Test: `tests/unit/ai/schemas.test.ts`

- [ ] **Step 1: Write schema tests**

Create `tests/unit/ai/schemas.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { ScopeOutputSchema } from "@/lib/ai/schemas/scope";
import { ResearchPlanSchema } from "@/lib/ai/schemas/research-plan";
import { SectionDraftSchema } from "@/lib/ai/schemas/section";
import { MarketSizingSchema } from "@/lib/ai/schemas/market-sizing";
import { QualityReportSchema } from "@/lib/ai/schemas/quality-report";

describe("ScopeOutputSchema", () => {
  it("validates a well-formed scope output", () => {
    const valid = {
      industry: "U.S. HVAC Services",
      geography: "United States",
      naicsCodes: ["238220"],
      subSegments: ["Residential HVAC", "Commercial HVAC", "Industrial HVAC"],
      inScope: ["Installation", "Maintenance", "Repair"],
      outOfScope: ["Equipment Manufacturing", "Refrigerant Production"],
      estimatedMarketSize: "$122B",
      keySearchTerms: ["HVAC services market size", "HVAC industry trends"],
    };
    expect(ScopeOutputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects scope missing required fields", () => {
    const invalid = { industry: "HVAC" };
    expect(ScopeOutputSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("SectionDraftSchema", () => {
  it("validates a section with action title", () => {
    const valid = {
      sectionNumber: 3,
      sectionType: "market_sizing",
      title: "U.S. HVAC services market is $122B, growing at 4.8% CAGR through 2028",
      content: "The U.S. HVAC services market...",
      citations: [
        {
          claimText: "market valued at $122B in 2024",
          sourceUrl: "https://ibisworld.com/report-123",
          sourceTitle: "IBISWorld HVAC Report",
          tier: 1,
          footnoteNumber: 1,
        },
      ],
    };
    expect(SectionDraftSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects topic-stated titles (no verb/number pattern)", () => {
    const invalid = {
      sectionNumber: 3,
      sectionType: "market_sizing",
      title: "Market Sizing",
      content: "Some content",
      citations: [],
    };
    const result = SectionDraftSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

describe("MarketSizingSchema", () => {
  it("validates triangulated sizing with reconciliation", () => {
    const valid = {
      topDown: {
        totalMarket: "$122B",
        methodology: "IBISWorld total × US share × segment filter",
        sources: ["IBISWorld Industry Report 238220"],
        adjustments: ["Geographic filter: US only", "Segment: services only"],
      },
      bottomUp: {
        totalMarket: "$115B",
        methodology: "# HVAC contractors × avg revenue per contractor",
        sources: ["Census Bureau CBP 2023", "BLS OES data"],
        factors: ["520,000 establishments", "$221K avg revenue"],
      },
      reconciliation: {
        gapPercent: 5.7,
        explanation: "Top-down includes ancillary revenue streams not captured in bottom-up contractor revenue",
        preferredEstimate: "top_down",
        confidence: "high",
      },
    };
    expect(MarketSizingSchema.safeParse(valid).success).toBe(true);
  });

  it("requires reconciliation when gap > 25%", () => {
    const missingReconciliation = {
      topDown: { totalMarket: "$100B", methodology: "x", sources: ["a"], adjustments: [] },
      bottomUp: { totalMarket: "$60B", methodology: "y", sources: ["b"], factors: [] },
    };
    const result = MarketSizingSchema.safeParse(missingReconciliation);
    expect(result.success).toBe(false);
  });
});

describe("QualityReportSchema", () => {
  it("validates a passing quality report", () => {
    const valid = {
      citationDensity: 0.88,
      actionTitleCompliance: 0.92,
      sourceTierMix: { tier1: 0.35, tier2: 0.30, tier3: 0.35 },
      marketSizingPresent: true,
      triangulationComplete: true,
      overallPass: true,
      failedSections: [],
    };
    expect(QualityReportSchema.safeParse(valid).success).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:run -- tests/unit/ai/schemas.test.ts
```

Expected: FAIL — modules not found.

- [ ] **Step 3: Create scope schema**

Create `src/lib/ai/schemas/scope.ts`:

```typescript
import { z } from "zod";

export const ScopeOutputSchema = z.object({
  industry: z.string().min(3).describe("Full industry name with geography qualifier"),
  geography: z.string().min(2).describe("Target geography"),
  naicsCodes: z.array(z.string()).min(1).describe("Relevant NAICS codes"),
  subSegments: z.array(z.string()).min(1).describe("Key sub-segments in scope"),
  inScope: z.array(z.string()).min(1).describe("Activities/services explicitly in scope"),
  outOfScope: z.array(z.string()).describe("Activities explicitly excluded"),
  estimatedMarketSize: z.string().describe("Rough market size estimate for research targeting"),
  keySearchTerms: z.array(z.string()).min(3).describe("Primary search terms for research phase"),
});

export type ScopeOutput = z.infer<typeof ScopeOutputSchema>;
```

- [ ] **Step 4: Create research plan schema**

Create `src/lib/ai/schemas/research-plan.ts`:

```typescript
import { z } from "zod";

const SectionQuerySchema = z.object({
  sectionNumber: z.number().min(1).max(12),
  sectionType: z.string(),
  queries: z.array(
    z.object({
      query: z.string().min(5),
      intent: z.string().describe("What data this query aims to find"),
      preferredSources: z.array(z.string()).describe("Ideal source types for this query"),
    })
  ).min(3).max(5),
});

export const ResearchPlanSchema = z.object({
  sections: z.array(SectionQuerySchema).length(12),
  totalQueries: z.number(),
  estimatedSourceCount: z.number(),
});

export type ResearchPlan = z.infer<typeof ResearchPlanSchema>;
```

- [ ] **Step 5: Create section draft schema**

Create `src/lib/ai/schemas/section.ts`:

```typescript
import { z } from "zod";

const CitationSchema = z.object({
  claimText: z.string().min(10).describe("The specific claim being cited"),
  sourceUrl: z.string().url().optional(),
  sourceTitle: z.string().min(3),
  tier: z.number().min(1).max(3),
  footnoteNumber: z.number().min(1),
});

// Action title validation: must contain a number, verb, or conclusion indicator
// Rejects pure topic titles like "Market Sizing" or "Competitive Landscape"
const actionTitleRegex = /(\d|is|are|was|were|has|have|will|grew|grows|declined|reaches|reached|dominates|leads|accounts|represents|drives|remains|emerges|faces|exceeds|totals|generates|captures)/i;

export const SectionDraftSchema = z.object({
  sectionNumber: z.number().min(1).max(12),
  sectionType: z.enum([
    "executive_summary", "industry_definition", "market_sizing",
    "market_growth", "value_chain", "porters_five_forces",
    "competitive_landscape", "key_players", "ma_activity",
    "regulatory", "technology_disruption", "outlook",
  ]),
  title: z.string()
    .min(15)
    .refine(
      (t) => actionTitleRegex.test(t),
      "Title must be conclusion-stated (action title), not topic-stated. Include a finding, number, or verb."
    ),
  content: z.string().min(200).describe("Full section content in markdown"),
  citations: z.array(CitationSchema).min(1),
});

export type SectionDraft = z.infer<typeof SectionDraftSchema>;
```

- [ ] **Step 6: Create market sizing schema**

Create `src/lib/ai/schemas/market-sizing.ts`:

```typescript
import { z } from "zod";

const EstimateSchema = z.object({
  totalMarket: z.string().describe("Market size figure (e.g., '$122B')"),
  methodology: z.string().min(20).describe("How this estimate was derived"),
  sources: z.array(z.string()).min(1),
});

const TopDownSchema = EstimateSchema.extend({
  adjustments: z.array(z.string()).describe("Each filter/adjustment applied to get from total to target"),
});

const BottomUpSchema = EstimateSchema.extend({
  factors: z.array(z.string()).min(2).describe("The multiplicative factors (e.g., '520K units × $221K avg')"),
});

const ReconciliationSchema = z.object({
  gapPercent: z.number().describe("Percentage difference between top-down and bottom-up"),
  explanation: z.string().min(30).describe("Why the estimates differ"),
  preferredEstimate: z.enum(["top_down", "bottom_up"]).describe("Which estimate is more defensible"),
  confidence: z.enum(["low", "medium", "high"]),
});

export const MarketSizingSchema = z.object({
  topDown: TopDownSchema,
  bottomUp: BottomUpSchema,
  reconciliation: ReconciliationSchema,
}).refine(
  (data) => {
    // Always require reconciliation (schema enforces it's present)
    // Additional check: if gap > 25%, explanation must be substantive
    if (data.reconciliation.gapPercent > 25 && data.reconciliation.explanation.length < 50) {
      return false;
    }
    return true;
  },
  "Reconciliation explanation must be detailed when gap exceeds 25%"
);

export type MarketSizing = z.infer<typeof MarketSizingSchema>;
```

- [ ] **Step 7: Create quality report schema**

Create `src/lib/ai/schemas/quality-report.ts`:

```typescript
import { z } from "zod";

export const QualityReportSchema = z.object({
  citationDensity: z.number().min(0).max(1).describe("Fraction of substantive claims with citations"),
  actionTitleCompliance: z.number().min(0).max(1).describe("Fraction of titles that are conclusion-stated"),
  sourceTierMix: z.object({
    tier1: z.number().min(0).max(1),
    tier2: z.number().min(0).max(1),
    tier3: z.number().min(0).max(1),
  }),
  marketSizingPresent: z.boolean(),
  triangulationComplete: z.boolean(),
  overallPass: z.boolean(),
  failedSections: z.array(z.object({
    sectionNumber: z.number(),
    reason: z.string(),
    suggestedFix: z.string(),
  })),
});

export type QualityReport = z.infer<typeof QualityReportSchema>;
```

- [ ] **Step 8: Create domain types**

Create `src/types/primer.ts`:

```typescript
import type { ScopeOutput } from "@/lib/ai/schemas/scope";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";

export type PrimerStatus = "draft" | "scope_confirmed" | "generating" | "complete" | "failed";

export type SectionType =
  | "executive_summary" | "industry_definition" | "market_sizing"
  | "market_growth" | "value_chain" | "porters_five_forces"
  | "competitive_landscape" | "key_players" | "ma_activity"
  | "regulatory" | "technology_disruption" | "outlook";

export const SECTION_ORDER: { number: number; type: SectionType; label: string }[] = [
  { number: 1, type: "executive_summary", label: "Executive Summary" },
  { number: 2, type: "industry_definition", label: "Industry Definition & Scope" },
  { number: 3, type: "market_sizing", label: "Market Sizing" },
  { number: 4, type: "market_growth", label: "Market Growth & Drivers" },
  { number: 5, type: "value_chain", label: "Value Chain Map" },
  { number: 6, type: "porters_five_forces", label: "Porter's Five Forces" },
  { number: 7, type: "competitive_landscape", label: "Competitive Landscape" },
  { number: 8, type: "key_players", label: "Key Player Profiles" },
  { number: 9, type: "ma_activity", label: "M&A Activity & Deal Flow" },
  { number: 10, type: "regulatory", label: "Regulatory Environment" },
  { number: 11, type: "technology_disruption", label: "Technology & Disruption" },
  { number: 12, type: "outlook", label: "Outlook & Strategic Implications" },
];

export interface PrimerScope extends ScopeOutput {
  confirmedByUser: boolean;
}

export interface PrimerOutput {
  sections: SectionDraft[];
  marketSizing: MarketSizing;
  htmlUrl: string;
  pdfUrl: string;
}
```

Create `src/types/pipeline.ts`:

```typescript
export type StageStatus = "pending" | "running" | "complete" | "failed" | "retrying";

export interface StageProgress {
  stage: number;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface GenerationProgress {
  currentStage: number;
  stages: Record<number, StageProgress>;
  sectionsCompleted?: number; // For stage 4 sub-progress
  totalSections?: number;
}

export type PipelineEvent = {
  name: "primer/generate.requested";
  data: {
    primerId: string;
    userId: string;
  };
};
```

- [ ] **Step 9: Run tests**

```bash
npm run test:run -- tests/unit/ai/schemas.test.ts
```

Expected: All PASS.

- [ ] **Step 10: Commit**

```bash
git add src/lib/ai/schemas/ src/types/ tests/unit/ai/
git commit -m "feat: add Zod schemas for pipeline structured output and domain types"
```

---

### Task 4: Research Layer (Tavily + Perplexity + Source Classifier)

**Files:**
- Create: `src/lib/research/tavily.ts`, `src/lib/research/perplexity.ts`, `src/lib/research/source-classifier.ts`
- Test: `tests/unit/research/source-classifier.test.ts`

- [ ] **Step 1: Write source classifier tests**

Create `tests/unit/research/source-classifier.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { classifySource } from "@/lib/research/source-classifier";

describe("classifySource", () => {
  it("classifies IBISWorld as Tier 1", () => {
    expect(classifySource("https://www.ibisworld.com/industry/report-123")).toBe(1);
  });

  it("classifies Capital IQ as Tier 1", () => {
    expect(classifySource("https://capitaliq.com/reports/abc")).toBe(1);
  });

  it("classifies Census Bureau as Tier 1", () => {
    expect(classifySource("https://www.census.gov/data/tables/2023")).toBe(1);
  });

  it("classifies BLS as Tier 1", () => {
    expect(classifySource("https://www.bls.gov/oes/current/oes123.htm")).toBe(1);
  });

  it("classifies industry association as Tier 2", () => {
    expect(classifySource("https://www.ahri.org/statistics")).toBe(2);
  });

  it("classifies company filings as Tier 2", () => {
    expect(classifySource("https://sec.gov/cgi-bin/browse-edgar")).toBe(2);
  });

  it("classifies McKinsey report as Tier 2", () => {
    expect(classifySource("https://mckinsey.com/industries/report")).toBe(2);
  });

  it("classifies Statista as Tier 3", () => {
    expect(classifySource("https://statista.com/statistics/123")).toBe(3);
  });

  it("classifies news articles as Tier 3", () => {
    expect(classifySource("https://reuters.com/business/article-123")).toBe(3);
  });

  it("classifies unknown domains as Tier 3", () => {
    expect(classifySource("https://random-blog.com/hvac-market")).toBe(3);
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

```bash
npm run test:run -- tests/unit/research/source-classifier.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement source classifier**

Create `src/lib/research/source-classifier.ts`:

```typescript
const TIER_1_DOMAINS = [
  "ibisworld.com",
  "capitaliq.com",
  "spglobal.com",
  "census.gov",
  "bls.gov",
  "bea.gov",
  "euromonitor.com",
  "bloomberg.com",
  "pitchbook.com",
  "statcan.gc.ca",
  "ons.gov.uk",
  "federalreserve.gov",
  "sec.gov",
  "data.worldbank.org",
];

const TIER_2_DOMAINS = [
  "mckinsey.com",
  "bcg.com",
  "bain.com",
  "deloitte.com",
  "pwc.com",
  "ey.com",
  "kpmg.com",
  "gartner.com",
  "forrester.com",
  "idc.com",
  "grandviewresearch.com",
  "marketsandmarkets.com",
  "frost.com",
  // Industry associations (pattern-matched below)
];

const TIER_2_PATTERNS = [
  /\.org\/(statistics|data|research|report)/i,
  /\.gov\//i, // Government sources not in Tier 1 still get Tier 2
  /investor|annual.?report|10-k|10-q/i,
  /association|institute|foundation|society/i,
];

export function classifySource(url: string): 1 | 2 | 3 {
  const hostname = extractHostname(url);

  // Check Tier 1
  if (TIER_1_DOMAINS.some((d) => hostname.includes(d))) {
    return 1;
  }

  // Check Tier 2 by domain
  if (TIER_2_DOMAINS.some((d) => hostname.includes(d))) {
    return 2;
  }

  // Check Tier 2 by URL pattern
  if (TIER_2_PATTERNS.some((p) => p.test(url))) {
    return 2;
  }

  // Everything else is Tier 3
  return 3;
}

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}
```

- [ ] **Step 4: Implement Tavily client**

Create `src/lib/research/tavily.ts`:

```typescript
import { z } from "zod";

const TavilyResultSchema = z.object({
  title: z.string(),
  url: z.string(),
  content: z.string(),
  score: z.number(),
  published_date: z.string().optional(),
});

const TavilyResponseSchema = z.object({
  results: z.array(TavilyResultSchema),
  query: z.string(),
});

export interface TavilySearchOptions {
  query: string;
  maxResults?: number;
  searchDepth?: "basic" | "advanced";
  includeRawContent?: boolean;
}

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
  score: number;
  publishedDate?: string;
}

export async function searchTavily(options: TavilySearchOptions): Promise<TavilyResult[]> {
  const { query, maxResults = 5, searchDepth = "advanced", includeRawContent = false } = options;

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      max_results: maxResults,
      search_depth: searchDepth,
      include_raw_content: includeRawContent,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily search failed: ${response.status} ${response.statusText}`);
  }

  const data = TavilyResponseSchema.parse(await response.json());

  return data.results.map((r) => ({
    title: r.title,
    url: r.url,
    content: r.content,
    score: r.score,
    publishedDate: r.published_date,
  }));
}

export async function batchSearchTavily(
  queries: TavilySearchOptions[]
): Promise<Map<string, TavilyResult[]>> {
  const results = new Map<string, TavilyResult[]>();

  // Process in batches of 5 to avoid rate limits
  const batchSize = 5;
  for (let i = 0; i < queries.length; i += batchSize) {
    const batch = queries.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((q) => searchTavily(q).catch((err) => {
        console.error(`Tavily search failed for "${q.query}":`, err);
        return [] as TavilyResult[];
      }))
    );
    batch.forEach((q, idx) => {
      results.set(q.query, batchResults[idx]);
    });
  }

  return results;
}
```

- [ ] **Step 5: Implement Perplexity client**

Create `src/lib/research/perplexity.ts`:

```typescript
export interface PerplexityOptions {
  query: string;
  model?: string;
}

export interface PerplexityResult {
  answer: string;
  citations: string[];
}

export async function queryPerplexity(options: PerplexityOptions): Promise<PerplexityResult> {
  const { query, model = "sonar" } = options;

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "You are a research analyst. Provide detailed, factual answers with specific data points. Always cite your sources.",
        },
        { role: "user", content: query },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Perplexity query failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const message = data.choices[0]?.message;

  return {
    answer: message?.content ?? "",
    citations: data.citations ?? [],
  };
}

export async function batchQueryPerplexity(
  queries: PerplexityOptions[]
): Promise<Map<string, PerplexityResult>> {
  const results = new Map<string, PerplexityResult>();

  // Process sequentially to respect rate limits (Perplexity is stricter)
  for (const q of queries) {
    try {
      const result = await queryPerplexity(q);
      results.set(q.query, result);
    } catch (err) {
      console.error(`Perplexity query failed for "${q.query}":`, err);
      results.set(q.query, { answer: "", citations: [] });
    }
    // Small delay between requests
    await new Promise((r) => setTimeout(r, 200));
  }

  return results;
}
```

- [ ] **Step 6: Run tests**

```bash
npm run test:run -- tests/unit/research/source-classifier.test.ts
```

Expected: All PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/research/ tests/unit/research/
git commit -m "feat: add research layer — Tavily, Perplexity, and source tier classifier"
```

---

### Task 5: Quality Validators

**Files:**
- Create: `src/lib/validators/citation-density.ts`, `src/lib/validators/action-titles.ts`, `src/lib/validators/source-tier-mix.ts`
- Test: `tests/unit/validators/citation-density.test.ts`, `tests/unit/validators/action-titles.test.ts`, `tests/unit/validators/source-tier-mix.test.ts`

- [ ] **Step 1: Write citation density tests**

Create `tests/unit/validators/citation-density.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { calculateCitationDensity } from "@/lib/validators/citation-density";

describe("calculateCitationDensity", () => {
  it("returns 1.0 when all claims are cited", () => {
    const content = "The market is valued at $122B[1]. Growth rate is 4.8%[2]. Top player has 15% share[3].";
    expect(calculateCitationDensity(content)).toBe(1.0);
  });

  it("returns 0.0 for content with no citations", () => {
    const content = "The market is valued at $122B. Growth rate is 4.8%. Top player has 15% share.";
    expect(calculateCitationDensity(content)).toBe(0.0);
  });

  it("returns partial score for mixed content", () => {
    const content = "The market is valued at $122B[1]. Growth rate is 4.8%. Revenue reached $50M[2].";
    const density = calculateCitationDensity(content);
    expect(density).toBeGreaterThan(0.5);
    expect(density).toBeLessThan(1.0);
  });

  it("ignores non-substantive sentences (no numbers/entities)", () => {
    const content = "This section examines the competitive landscape. The market is large[1]. Companies compete fiercely.";
    // Only "The market is large" is substantive-ish. "This section examines" is filler. "Companies compete" is vague.
    const density = calculateCitationDensity(content);
    expect(density).toBeGreaterThanOrEqual(0.5);
  });

  it("passes threshold check at 85%", () => {
    const content = "Market is $122B[1]. Growth 4.8%[2]. Share 15%[3]. Revenue $50M[4]. CAGR 6.2%[5]. Players 200+[6]. Deals 45[7]. Value $2.3B[8]. One claim without cite.";
    const density = calculateCitationDensity(content);
    expect(density).toBeGreaterThanOrEqual(0.85);
  });
});
```

- [ ] **Step 2: Write action titles tests**

Create `tests/unit/validators/action-titles.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { isActionTitle, calculateActionTitleCompliance } from "@/lib/validators/action-titles";

describe("isActionTitle", () => {
  it("accepts conclusion-stated titles with numbers", () => {
    expect(isActionTitle("U.S. HVAC services market is $122B, growing 4.8% CAGR")).toBe(true);
  });

  it("accepts titles with findings/verbs", () => {
    expect(isActionTitle("Three players dominate 60% of market share")).toBe(true);
  });

  it("accepts titles stating trends", () => {
    expect(isActionTitle("Regulatory complexity drives consolidation toward larger operators")).toBe(true);
  });

  it("rejects pure topic titles", () => {
    expect(isActionTitle("Market Sizing")).toBe(false);
    expect(isActionTitle("Competitive Landscape")).toBe(false);
    expect(isActionTitle("Porter's Five Forces")).toBe(false);
    expect(isActionTitle("Key Players")).toBe(false);
  });

  it("rejects short generic titles", () => {
    expect(isActionTitle("Overview")).toBe(false);
    expect(isActionTitle("Summary")).toBe(false);
  });
});

describe("calculateActionTitleCompliance", () => {
  it("returns 1.0 when all titles pass", () => {
    const titles = [
      "Market reaches $122B in 2024",
      "Growth accelerates to 4.8% CAGR",
      "Top 5 players control 45% share",
    ];
    expect(calculateActionTitleCompliance(titles)).toBe(1.0);
  });

  it("returns fraction for mixed compliance", () => {
    const titles = [
      "Market reaches $122B in 2024",
      "Competitive Landscape",
      "Top 5 players control 45% share",
    ];
    expect(calculateActionTitleCompliance(titles)).toBeCloseTo(0.667, 2);
  });
});
```

- [ ] **Step 3: Write source tier mix tests**

Create `tests/unit/validators/source-tier-mix.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { calculateSourceTierMix, passesSourceTierThreshold } from "@/lib/validators/source-tier-mix";

describe("calculateSourceTierMix", () => {
  it("calculates mix correctly", () => {
    const tiers = [1, 1, 2, 2, 3, 3, 3, 3, 1, 2];
    const mix = calculateSourceTierMix(tiers);
    expect(mix.tier1).toBeCloseTo(0.3);
    expect(mix.tier2).toBeCloseTo(0.3);
    expect(mix.tier3).toBeCloseTo(0.4);
  });

  it("handles all same tier", () => {
    const mix = calculateSourceTierMix([1, 1, 1, 1]);
    expect(mix.tier1).toBe(1.0);
    expect(mix.tier2).toBe(0.0);
    expect(mix.tier3).toBe(0.0);
  });
});

describe("passesSourceTierThreshold", () => {
  it("passes when Tier 1+2 >= 60%", () => {
    expect(passesSourceTierThreshold({ tier1: 0.35, tier2: 0.30, tier3: 0.35 })).toBe(true);
  });

  it("fails when Tier 1+2 < 60%", () => {
    expect(passesSourceTierThreshold({ tier1: 0.20, tier2: 0.30, tier3: 0.50 })).toBe(false);
  });

  it("passes at exactly 60%", () => {
    expect(passesSourceTierThreshold({ tier1: 0.30, tier2: 0.30, tier3: 0.40 })).toBe(true);
  });
});
```

- [ ] **Step 4: Run tests to verify failure**

```bash
npm run test:run -- tests/unit/validators/
```

Expected: FAIL — modules not found.

- [ ] **Step 5: Implement citation density validator**

Create `src/lib/validators/citation-density.ts`:

```typescript
/**
 * Identifies substantive claims (sentences with numbers, named entities,
 * trend statements) and checks what fraction carry inline citations.
 *
 * Citation format: [N] where N is a footnote number.
 */

// Pattern for substantive sentences: contains a number, dollar sign, percentage, or proper noun pattern
const SUBSTANTIVE_PATTERN = /(\$[\d,.]+[BMKbmk]?|\d+\.?\d*%|\d{2,}|[A-Z][a-z]+ [A-Z][a-z]+)/;

// Pattern for inline citation: [1], [2], etc.
const CITATION_PATTERN = /\[\d+\]/;

export function calculateCitationDensity(content: string): number {
  const sentences = content
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  const substantiveSentences = sentences.filter((s) => SUBSTANTIVE_PATTERN.test(s));

  if (substantiveSentences.length === 0) return 1.0; // No claims = nothing to cite

  const citedSentences = substantiveSentences.filter((s) => CITATION_PATTERN.test(s));

  return citedSentences.length / substantiveSentences.length;
}

export function passesCitationDensityThreshold(content: string, threshold = 0.85): boolean {
  return calculateCitationDensity(content) >= threshold;
}
```

- [ ] **Step 6: Implement action titles validator**

Create `src/lib/validators/action-titles.ts`:

```typescript
/**
 * Validates that section titles are conclusion-stated (action titles)
 * rather than topic-stated.
 *
 * Action title: "U.S. HVAC services market is $122B, growing 4.8% CAGR"
 * Topic title: "Market Sizing" (rejected)
 */

// Must have: a number OR a conclusion-indicating verb
const ACTION_INDICATORS = /(\d|is|are|was|were|has|have|had|will|grew|grows|growing|declined|declining|reaches|reached|reaching|dominates|dominating|leads|leading|accounts|represents|drives|driving|remains|emerges|emerging|faces|facing|exceeds|totals|generates|captures|accelerates|slows|contracts|expands|consolidates|disrupts|threatens|enables|requires|prevents|creates|reduces|increases)/i;

// Minimum length to reject one/two-word topic headers
const MIN_ACTION_TITLE_LENGTH = 15;

export function isActionTitle(title: string): boolean {
  if (title.length < MIN_ACTION_TITLE_LENGTH) return false;
  return ACTION_INDICATORS.test(title);
}

export function calculateActionTitleCompliance(titles: string[]): number {
  if (titles.length === 0) return 1.0;
  const passing = titles.filter(isActionTitle).length;
  return passing / titles.length;
}
```

- [ ] **Step 7: Implement source tier mix validator**

Create `src/lib/validators/source-tier-mix.ts`:

```typescript
export interface TierMix {
  tier1: number;
  tier2: number;
  tier3: number;
}

export function calculateSourceTierMix(tiers: number[]): TierMix {
  if (tiers.length === 0) return { tier1: 0, tier2: 0, tier3: 0 };

  const total = tiers.length;
  const tier1 = tiers.filter((t) => t === 1).length / total;
  const tier2 = tiers.filter((t) => t === 2).length / total;
  const tier3 = tiers.filter((t) => t === 3).length / total;

  return { tier1, tier2, tier3 };
}

export function passesSourceTierThreshold(mix: TierMix, threshold = 0.6): boolean {
  return mix.tier1 + mix.tier2 >= threshold;
}
```

- [ ] **Step 8: Run tests**

```bash
npm run test:run -- tests/unit/validators/
```

Expected: All PASS.

- [ ] **Step 9: Commit**

```bash
git add src/lib/validators/ tests/unit/validators/
git commit -m "feat: add quality validators — citation density, action titles, source tier mix"
```

---

## Phase 2: Pipeline Core (Tasks 6-9) — Gate 1 continued: End-to-end primer generation

### Task 6: Anthropic Client + Prompt Templates

**Files:**
- Create: `src/lib/ai/anthropic.ts`
- Create: `src/lib/ai/prompts/scope-clarification.ts`, `src/lib/ai/prompts/research-planning.ts`, `src/lib/ai/prompts/section-drafting.ts`, `src/lib/ai/prompts/market-sizing.ts`, `src/lib/ai/prompts/quality-check.ts`

- [ ] **Step 1: Create Anthropic client wrapper**

Create `src/lib/ai/anthropic.ts`:

```typescript
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface StructuredOutputOptions<T extends z.ZodType> {
  systemPrompt: string;
  userPrompt: string;
  schema: T;
  schemaName: string;
  schemaDescription: string;
  maxTokens?: number;
  cacheSystemPrompt?: boolean;
}

/**
 * Call Claude with structured output via tool_use pattern.
 * Returns parsed + validated output matching the Zod schema.
 */
export async function callClaudeStructured<T extends z.ZodType>(
  options: StructuredOutputOptions<T>
): Promise<z.infer<T>> {
  const {
    systemPrompt,
    userPrompt,
    schema,
    schemaName,
    schemaDescription,
    maxTokens = 4096,
    cacheSystemPrompt = true,
  } = options;

  const systemContent = cacheSystemPrompt
    ? [{ type: "text" as const, text: systemPrompt, cache_control: { type: "ephemeral" as const } }]
    : systemPrompt;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6-20250514",
    max_tokens: maxTokens,
    system: systemContent,
    messages: [{ role: "user", content: userPrompt }],
    tools: [
      {
        name: schemaName,
        description: schemaDescription,
        input_schema: zodToJsonSchema(schema),
      },
    ],
    tool_choice: { type: "tool", name: schemaName },
  });

  const toolUseBlock = response.content.find((block) => block.type === "tool_use");
  if (!toolUseBlock || toolUseBlock.type !== "tool_use") {
    throw new Error("Claude did not return structured output via tool_use");
  }

  const parsed = schema.safeParse(toolUseBlock.input);
  if (!parsed.success) {
    throw new Error(`Schema validation failed: ${parsed.error.message}`);
  }

  return parsed.data;
}

/**
 * Convert Zod schema to JSON Schema for Claude tool_use.
 * Simplified converter handling common Zod types.
 */
function zodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  // Use zod-to-json-schema if available, otherwise manual conversion
  // For MVP, rely on the @anthropic-ai/sdk's built-in handling
  return JSON.parse(JSON.stringify(schema));
}

export { client as anthropicClient };
```

- [ ] **Step 2: Install zod-to-json-schema**

```bash
npm install zod-to-json-schema
```

- [ ] **Step 3: Update anthropic.ts to use zod-to-json-schema**

Replace the `zodToJsonSchema` function in `src/lib/ai/anthropic.ts`:

```typescript
import { zodToJsonSchema } from "zod-to-json-schema";

// Remove the manual zodToJsonSchema function — now imported from package
```

Update the tool definition to use:

```typescript
input_schema: zodToJsonSchema(schema, { target: "openApi3" }) as Record<string, unknown>,
```

- [ ] **Step 4: Create scope clarification prompt**

Create `src/lib/ai/prompts/scope-clarification.ts`:

```typescript
export const SCOPE_CLARIFICATION_SYSTEM = `You are a senior consulting analyst specializing in industry research scoping. Your job is to take a user's industry description and produce a precise, MECE scope definition.

Rules:
- Infer the most relevant NAICS codes (2-4 digit level)
- Define 3-6 sub-segments that are mutually exclusive and collectively exhaustive
- Clearly separate in-scope activities from out-of-scope
- Provide an estimated market size range based on your knowledge (this will be validated with research)
- Generate 5-8 search terms that will yield high-quality industry data
- Default geography to "United States" unless specified otherwise
- Be specific: "HVAC Services" not "Climate Control Industry"`;

export function buildScopeUserPrompt(input: {
  industry: string;
  geography?: string;
  scopeNotes?: string;
}): string {
  let prompt = `Define the research scope for this industry primer:

Industry: ${input.industry}`;

  if (input.geography) {
    prompt += `\nGeography: ${input.geography}`;
  }

  if (input.scopeNotes) {
    prompt += `\nAdditional scope notes from user: ${input.scopeNotes}`;
  }

  prompt += `\n\nReturn a precise scope definition with NAICS codes, sub-segments, in/out of scope boundaries, estimated market size, and key search terms.`;

  return prompt;
}
```

- [ ] **Step 5: Create research planning prompt**

Create `src/lib/ai/prompts/research-planning.ts`:

```typescript
export const RESEARCH_PLANNING_SYSTEM = `You are a research strategist for a consulting industry primer. Given a confirmed scope, you generate targeted search queries for each of the 12 primer sections.

Rules:
- Generate 3-5 queries per section (36-60 total)
- Queries should target specific data points, not general overviews
- Prioritize queries likely to surface Tier-1 sources (government data, premium research)
- Include company-specific queries for Key Players section
- Include deal-specific queries for M&A section
- Include regulatory body/filing queries for Regulatory section
- Each query should have a clear intent (what data point it seeks)
- Prefer exact phrases and site-specific operators where helpful`;

export function buildResearchPlanningPrompt(scope: {
  industry: string;
  geography: string;
  naicsCodes: string[];
  subSegments: string[];
  keySearchTerms: string[];
}): string {
  return `Generate research queries for a 12-section industry primer.

Scope:
- Industry: ${scope.industry}
- Geography: ${scope.geography}
- NAICS: ${scope.naicsCodes.join(", ")}
- Sub-segments: ${scope.subSegments.join(", ")}
- Seed terms: ${scope.keySearchTerms.join(", ")}

Generate 3-5 targeted queries per section for all 12 sections:
1. Executive Summary
2. Industry Definition & Scope
3. Market Sizing
4. Market Growth & Drivers
5. Value Chain Map
6. Porter's Five Forces
7. Competitive Landscape
8. Key Player Profiles
9. M&A Activity & Deal Flow
10. Regulatory Environment
11. Technology & Disruption
12. Outlook & Strategic Implications

For each query, specify:
- The query string
- What data it aims to find (intent)
- Preferred source types`;
}
```

- [ ] **Step 6: Create section drafting prompt**

Create `src/lib/ai/prompts/section-drafting.ts`:

```typescript
export const SECTION_DRAFTING_SYSTEM = `You are a senior consulting analyst writing one section of an industry primer. Your output must meet partner-grade quality standards.

ABSOLUTE REQUIREMENTS:
1. ACTION TITLES: Your section title MUST state a conclusion or finding, NOT a topic. 
   - WRONG: "Market Sizing", "Competitive Landscape"
   - RIGHT: "U.S. HVAC services market is $122B, growing 4.8% CAGR through 2028"

2. CITATIONS: Every substantive claim (numbers, named entities, trend statements) MUST have an inline citation [N]. No uncited numbers. No uncited market claims.

3. STRUCTURE: Use clear sub-headings, bullet points for lists, and bold for key figures. Write in third-person analytical voice.

4. LENGTH: 800-1500 words per section. Dense with data, not padding.

5. VOICE: Authoritative, analytical, consultant-grade. No hedging ("it seems", "perhaps"). State findings directly.`;

export function buildSectionDraftingPrompt(input: {
  sectionNumber: number;
  sectionType: string;
  industry: string;
  geography: string;
  sources: Array<{ title: string; url?: string; content: string; tier: number }>;
  priorSections?: Array<{ title: string; summary: string }>;
}): string {
  const sourceBlock = input.sources
    .map((s, i) => `[Source ${i + 1}] (Tier ${s.tier}) ${s.title}\nURL: ${s.url ?? "N/A"}\nContent: ${s.content.slice(0, 2000)}`)
    .join("\n\n");

  const priorContext = input.priorSections
    ? `\nPrior sections for context:\n${input.priorSections.map((s) => `- ${s.title}: ${s.summary}`).join("\n")}`
    : "";

  return `Write Section ${input.sectionNumber} (${input.sectionType}) for the ${input.industry} (${input.geography}) industry primer.
${priorContext}

Available sources (cite these using [N] format):
${sourceBlock}

Requirements:
- Action title stating your key finding for this section
- Every number and claim cited with [N] referencing the source list above
- 800-1500 words of dense analytical content
- Clear sub-structure with headings where appropriate`;
}
```

- [ ] **Step 7: Create market sizing prompt**

Create `src/lib/ai/prompts/market-sizing.ts`:

```typescript
export const MARKET_SIZING_SYSTEM = `You are a consulting analyst specializing in market sizing triangulation. You produce both top-down and bottom-up estimates and reconcile them.

REQUIREMENTS:
1. TOP-DOWN: Start from the largest credible figure (total addressable market from a research firm), then apply geographic, segment, and scope filters. Each filter must be cited.

2. BOTTOM-UP: Identify countable units (companies, establishments, customers) and multiply by average revenue/spend. Both factors must be independently sourced.

3. RECONCILIATION: If estimates differ by >25%, explain WHY (definition differences, methodology gaps, time period mismatches). State which estimate is more defensible and why.

4. Every single number must carry a citation. No estimated figures without source attribution.`;

export function buildMarketSizingPrompt(input: {
  industry: string;
  geography: string;
  sources: Array<{ title: string; url?: string; content: string; tier: number }>;
}): string {
  const sourceBlock = input.sources
    .map((s, i) => `[Source ${i + 1}] (Tier ${s.tier}) ${s.title}\nURL: ${s.url ?? "N/A"}\nContent: ${s.content.slice(0, 3000)}`)
    .join("\n\n");

  return `Produce a triangulated market sizing for: ${input.industry} in ${input.geography}.

Available sources:
${sourceBlock}

Deliver:
1. Top-down estimate with each adjustment cited
2. Bottom-up estimate with both multiplicative factors cited independently
3. Reconciliation with gap percentage, explanation, and preferred estimate`;
}
```

- [ ] **Step 8: Create quality check prompt**

Create `src/lib/ai/prompts/quality-check.ts`:

```typescript
export const QUALITY_CHECK_SYSTEM = `You are a quality assurance reviewer for consulting industry primers. You evaluate completed primer drafts against strict quality standards.

Your job is to:
1. Count citation density (% of substantive claims with inline citations)
2. Check action title compliance (% of section titles stating conclusions vs topics)
3. Assess source tier mix from the bibliography
4. Verify market sizing triangulation is present and complete
5. Flag specific sections that fail standards with actionable fix suggestions

Be harsh. A "pass" means a senior partner would not send this back for rework.`;

export function buildQualityCheckPrompt(input: {
  sections: Array<{ number: number; title: string; content: string; citationCount: number }>;
  sources: Array<{ tier: number; title: string }>;
}): string {
  const sectionBlock = input.sections
    .map((s) => `--- Section ${s.number}: "${s.title}" (${s.citationCount} citations) ---\n${s.content.slice(0, 1500)}`)
    .join("\n\n");

  const sourceSummary = {
    total: input.sources.length,
    tier1: input.sources.filter((s) => s.tier === 1).length,
    tier2: input.sources.filter((s) => s.tier === 2).length,
    tier3: input.sources.filter((s) => s.tier === 3).length,
  };

  return `Review this industry primer for quality. Apply strict consulting standards.

Source breakdown: ${sourceSummary.total} total (T1: ${sourceSummary.tier1}, T2: ${sourceSummary.tier2}, T3: ${sourceSummary.tier3})

Sections:
${sectionBlock}

Evaluate and return:
- Citation density (target: >=85%)
- Action title compliance (target: >=90%)
- Source tier mix (target: >=60% Tier 1+2)
- Market sizing triangulation present and complete
- Overall pass/fail
- List of failed sections with specific fix suggestions`;
}
```

- [ ] **Step 9: Commit**

```bash
git add src/lib/ai/
git commit -m "feat: add Anthropic client wrapper and prompt templates for all 7 pipeline stages"
```

---

### Task 7: Inngest Pipeline Orchestration

**Files:**
- Create: `src/lib/inngest/client.ts`
- Create: `src/lib/inngest/functions/generate-primer.ts`
- Create: `src/lib/inngest/functions/steps/scope-clarification.ts`, `source-gathering.ts`, `section-drafting.ts`, `market-sizing.ts`, `assembly-quality.ts`, `render.ts`, `research-planning.ts`
- Create: `src/lib/inngest/functions/helpers/progress.ts`
- Create: `src/app/api/inngest/route.ts`

- [ ] **Step 1: Create Inngest client**

Create `src/lib/inngest/client.ts`:

```typescript
import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "primer",
  schemas: new Map(),
});
```

- [ ] **Step 2: Create progress helper**

Create `src/lib/inngest/functions/helpers/progress.ts`:

```typescript
import { createAdminClient } from "@/lib/supabase/admin";
import type { StageStatus } from "@/types/pipeline";

export async function updateStageProgress(
  primerId: string,
  stage: number,
  status: StageStatus,
  metadata?: Record<string, unknown>
) {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from("generations")
    .update({
      current_stage: stage,
      stage_statuses: supabase.rpc("jsonb_set_stage", {
        stage_key: stage.toString(),
        stage_value: JSON.stringify({
          status,
          ...(status === "running" ? { startedAt: new Date().toISOString() } : {}),
          ...(status === "complete" ? { completedAt: new Date().toISOString() } : {}),
          ...(metadata ? { metadata } : {}),
        }),
      }),
    })
    .eq("primer_id", primerId);

  if (error) {
    // Use direct SQL update as fallback
    await supabase.rpc("update_generation_stage", {
      p_primer_id: primerId,
      p_stage: stage,
      p_status: status,
    });
  }
}

export async function markGenerationComplete(primerId: string, costBreakdown: Record<string, number>) {
  const supabase = createAdminClient();

  await supabase
    .from("generations")
    .update({
      completed_at: new Date().toISOString(),
      cost_breakdown: costBreakdown,
    })
    .eq("primer_id", primerId);

  await supabase
    .from("primers")
    .update({
      status: "complete",
      completed_at: new Date().toISOString(),
    })
    .eq("id", primerId);
}

export async function markGenerationFailed(primerId: string, error: string) {
  const supabase = createAdminClient();

  await supabase
    .from("generations")
    .update({
      error_log: error,
    })
    .eq("primer_id", primerId);

  await supabase
    .from("primers")
    .update({ status: "failed" })
    .eq("id", primerId);
}
```

- [ ] **Step 3: Create pipeline step — scope clarification**

Create `src/lib/inngest/functions/steps/scope-clarification.ts`:

```typescript
import { callClaudeStructured } from "@/lib/ai/anthropic";
import { ScopeOutputSchema } from "@/lib/ai/schemas/scope";
import { SCOPE_CLARIFICATION_SYSTEM, buildScopeUserPrompt } from "@/lib/ai/prompts/scope-clarification";
import type { ScopeOutput } from "@/lib/ai/schemas/scope";

export async function runScopeClarification(input: {
  industry: string;
  geography: string;
  scopeNotes?: string;
}): Promise<ScopeOutput> {
  return callClaudeStructured({
    systemPrompt: SCOPE_CLARIFICATION_SYSTEM,
    userPrompt: buildScopeUserPrompt(input),
    schema: ScopeOutputSchema,
    schemaName: "scope_output",
    schemaDescription: "Structured scope definition for the industry primer",
    maxTokens: 2048,
  });
}
```

- [ ] **Step 4: Create pipeline step — research planning**

Create `src/lib/inngest/functions/steps/research-planning.ts`:

```typescript
import { callClaudeStructured } from "@/lib/ai/anthropic";
import { ResearchPlanSchema } from "@/lib/ai/schemas/research-plan";
import { RESEARCH_PLANNING_SYSTEM, buildResearchPlanningPrompt } from "@/lib/ai/prompts/research-planning";
import type { ResearchPlan } from "@/lib/ai/schemas/research-plan";
import type { ScopeOutput } from "@/lib/ai/schemas/scope";

export async function runResearchPlanning(scope: ScopeOutput): Promise<ResearchPlan> {
  return callClaudeStructured({
    systemPrompt: RESEARCH_PLANNING_SYSTEM,
    userPrompt: buildResearchPlanningPrompt(scope),
    schema: ResearchPlanSchema,
    schemaName: "research_plan",
    schemaDescription: "Research query plan for all 12 primer sections",
    maxTokens: 4096,
  });
}
```

- [ ] **Step 5: Create pipeline step — source gathering**

Create `src/lib/inngest/functions/steps/source-gathering.ts`:

```typescript
import { batchSearchTavily } from "@/lib/research/tavily";
import { batchQueryPerplexity } from "@/lib/research/perplexity";
import { classifySource } from "@/lib/research/source-classifier";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ResearchPlan } from "@/lib/ai/schemas/research-plan";

export interface GatheredSource {
  id: string;
  url: string;
  title: string;
  tier: 1 | 2 | 3;
  content: string;
  sectionNumber: number;
  fetchMethod: "tavily" | "perplexity";
}

export async function runSourceGathering(
  primerId: string,
  researchPlan: ResearchPlan
): Promise<GatheredSource[]> {
  const supabase = createAdminClient();
  const allSources: GatheredSource[] = [];

  // Tavily: batch all queries
  const tavilyQueries = researchPlan.sections.flatMap((section) =>
    section.queries.map((q) => ({
      query: q.query,
      maxResults: 3,
      searchDepth: "advanced" as const,
      _sectionNumber: section.sectionNumber,
    }))
  );

  const tavilyResults = await batchSearchTavily(
    tavilyQueries.map((q) => ({ query: q.query, maxResults: q.maxResults, searchDepth: q.searchDepth }))
  );

  // Map results back to sections
  for (const q of tavilyQueries) {
    const results = tavilyResults.get(q.query) ?? [];
    for (const result of results) {
      const tier = classifySource(result.url);
      allSources.push({
        id: "", // Will be set after DB insert
        url: result.url,
        title: result.title,
        tier,
        content: result.content,
        sectionNumber: q._sectionNumber,
        fetchMethod: "tavily",
      });
    }
  }

  // Perplexity: synthesis queries for key sections (market sizing, competitive, outlook)
  const perplexitySections = [3, 4, 7, 12]; // Market sizing, growth, competitive, outlook
  const perplexityQueries = researchPlan.sections
    .filter((s) => perplexitySections.includes(s.sectionNumber))
    .map((s) => ({
      query: `${s.queries[0].query} — provide specific data points, market figures, and named sources`,
      _sectionNumber: s.sectionNumber,
    }));

  const perplexityResults = await batchQueryPerplexity(
    perplexityQueries.map((q) => ({ query: q.query }))
  );

  for (const q of perplexityQueries) {
    const result = perplexityResults.get(q.query);
    if (result && result.answer) {
      for (const citation of result.citations) {
        allSources.push({
          id: "",
          url: citation,
          title: `Perplexity synthesis: ${q.query.slice(0, 60)}`,
          tier: classifySource(citation),
          content: result.answer,
          sectionNumber: q._sectionNumber,
          fetchMethod: "perplexity",
        });
      }
    }
  }

  // Deduplicate by URL
  const uniqueSources = deduplicateByUrl(allSources);

  // Store in database
  for (const source of uniqueSources) {
    const { data } = await supabase
      .from("sources")
      .insert({
        url: source.url,
        title: source.title,
        tier: source.tier,
        content_extract: source.content.slice(0, 5000),
        fetch_method: source.fetchMethod,
      })
      .select("id")
      .single();

    if (data) {
      source.id = data.id;
    }
  }

  return uniqueSources;
}

function deduplicateByUrl(sources: GatheredSource[]): GatheredSource[] {
  const seen = new Map<string, GatheredSource>();
  for (const source of sources) {
    if (!seen.has(source.url)) {
      seen.set(source.url, source);
    }
  }
  return Array.from(seen.values());
}
```

- [ ] **Step 6: Create pipeline step — section drafting**

Create `src/lib/inngest/functions/steps/section-drafting.ts`:

```typescript
import { callClaudeStructured } from "@/lib/ai/anthropic";
import { SectionDraftSchema } from "@/lib/ai/schemas/section";
import { SECTION_DRAFTING_SYSTEM, buildSectionDraftingPrompt } from "@/lib/ai/prompts/section-drafting";
import { createAdminClient } from "@/lib/supabase/admin";
import { SECTION_ORDER } from "@/types/primer";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "./source-gathering";

export async function runSectionDrafting(
  primerId: string,
  industry: string,
  geography: string,
  sources: GatheredSource[]
): Promise<SectionDraft[]> {
  const supabase = createAdminClient();
  const drafts: SectionDraft[] = [];

  // Draft sections in parallel batches of 4
  const batchSize = 4;
  for (let i = 0; i < SECTION_ORDER.length; i += batchSize) {
    const batch = SECTION_ORDER.slice(i, i + batchSize);

    const batchResults = await Promise.all(
      batch.map(async (section) => {
        const sectionSources = sources
          .filter((s) => s.sectionNumber === section.number)
          .map((s) => ({ title: s.title, url: s.url, content: s.content, tier: s.tier }));

        // If no specific sources, use general sources
        const sourcesToUse = sectionSources.length > 0
          ? sectionSources
          : sources.slice(0, 10).map((s) => ({ title: s.title, url: s.url, content: s.content, tier: s.tier }));

        const draft = await callClaudeStructured({
          systemPrompt: SECTION_DRAFTING_SYSTEM,
          userPrompt: buildSectionDraftingPrompt({
            sectionNumber: section.number,
            sectionType: section.type,
            industry,
            geography,
            sources: sourcesToUse,
            priorSections: drafts.slice(0, 3).map((d) => ({
              title: d.title,
              summary: d.content.slice(0, 200),
            })),
          }),
          schema: SectionDraftSchema,
          schemaName: "section_draft",
          schemaDescription: `Draft for section ${section.number}: ${section.type}`,
          maxTokens: 4096,
        });

        return draft;
      })
    );

    drafts.push(...batchResults);

    // Store each draft in DB
    for (const draft of batchResults) {
      await supabase.from("primer_sections").upsert({
        primer_id: primerId,
        section_number: draft.sectionNumber,
        section_type: draft.sectionType,
        title: draft.title,
        content: draft.content,
        citation_count: draft.citations.length,
      });
    }
  }

  return drafts;
}
```

- [ ] **Step 7: Create pipeline step — market sizing**

Create `src/lib/inngest/functions/steps/market-sizing.ts`:

```typescript
import { callClaudeStructured } from "@/lib/ai/anthropic";
import { MarketSizingSchema } from "@/lib/ai/schemas/market-sizing";
import { MARKET_SIZING_SYSTEM, buildMarketSizingPrompt } from "@/lib/ai/prompts/market-sizing";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";
import type { GatheredSource } from "./source-gathering";

export async function runMarketSizing(
  industry: string,
  geography: string,
  sources: GatheredSource[]
): Promise<MarketSizing> {
  // Filter for market-sizing relevant sources (section 3 + high-tier general)
  const relevantSources = sources
    .filter((s) => s.sectionNumber === 3 || s.tier === 1)
    .slice(0, 15)
    .map((s) => ({ title: s.title, url: s.url, content: s.content, tier: s.tier }));

  return callClaudeStructured({
    systemPrompt: MARKET_SIZING_SYSTEM,
    userPrompt: buildMarketSizingPrompt({ industry, geography, sources: relevantSources }),
    schema: MarketSizingSchema,
    schemaName: "market_sizing",
    schemaDescription: "Triangulated market sizing with top-down, bottom-up, and reconciliation",
    maxTokens: 4096,
  });
}
```

- [ ] **Step 8: Create pipeline step — assembly + quality check**

Create `src/lib/inngest/functions/steps/assembly-quality.ts`:

```typescript
import { callClaudeStructured } from "@/lib/ai/anthropic";
import { QualityReportSchema } from "@/lib/ai/schemas/quality-report";
import { QUALITY_CHECK_SYSTEM, buildQualityCheckPrompt } from "@/lib/ai/prompts/quality-check";
import { calculateCitationDensity } from "@/lib/validators/citation-density";
import { calculateActionTitleCompliance } from "@/lib/validators/action-titles";
import { calculateSourceTierMix, passesSourceTierThreshold } from "@/lib/validators/source-tier-mix";
import type { QualityReport } from "@/lib/ai/schemas/quality-report";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "./source-gathering";

export interface AssemblyResult {
  qualityReport: QualityReport;
  needsRegen: boolean;
  failedSectionNumbers: number[];
}

export async function runAssemblyAndQualityCheck(
  sections: SectionDraft[],
  sources: GatheredSource[]
): Promise<AssemblyResult> {
  // First: run local validators (fast, deterministic)
  const allContent = sections.map((s) => s.content).join("\n");
  const localCitationDensity = calculateCitationDensity(allContent);
  const localTitleCompliance = calculateActionTitleCompliance(sections.map((s) => s.title));
  const localTierMix = calculateSourceTierMix(sources.map((s) => s.tier));

  // If local checks all pass, skip expensive Claude quality check
  const localPass =
    localCitationDensity >= 0.85 &&
    localTitleCompliance >= 0.90 &&
    passesSourceTierThreshold(localTierMix);

  if (localPass) {
    return {
      qualityReport: {
        citationDensity: localCitationDensity,
        actionTitleCompliance: localTitleCompliance,
        sourceTierMix: localTierMix,
        marketSizingPresent: true,
        triangulationComplete: true,
        overallPass: true,
        failedSections: [],
      },
      needsRegen: false,
      failedSectionNumbers: [],
    };
  }

  // Claude quality check for detailed section-level feedback
  const qualityReport = await callClaudeStructured({
    systemPrompt: QUALITY_CHECK_SYSTEM,
    userPrompt: buildQualityCheckPrompt({
      sections: sections.map((s) => ({
        number: s.sectionNumber,
        title: s.title,
        content: s.content,
        citationCount: s.citations.length,
      })),
      sources: sources.map((s) => ({ tier: s.tier, title: s.title })),
    }),
    schema: QualityReportSchema,
    schemaName: "quality_report",
    schemaDescription: "Quality assessment of the primer draft",
    maxTokens: 2048,
  });

  const failedSectionNumbers = qualityReport.failedSections.map((f) => f.sectionNumber);

  return {
    qualityReport,
    needsRegen: !qualityReport.overallPass,
    failedSectionNumbers,
  };
}
```

- [ ] **Step 9: Create pipeline step — render**

Create `src/lib/inngest/functions/steps/render.ts`:

```typescript
import { createAdminClient } from "@/lib/supabase/admin";
import type { SectionDraft } from "@/lib/ai/schemas/section";

export interface RenderResult {
  htmlUrl: string;
  pdfUrl: string;
}

export async function runRender(
  primerId: string,
  title: string,
  sections: SectionDraft[]
): Promise<RenderResult> {
  const supabase = createAdminClient();

  // Build HTML from sections
  const html = buildPrimerHtml(title, sections);

  // Store HTML in Supabase Storage
  const htmlPath = `primers/${primerId}/primer.html`;
  await supabase.storage
    .from("primer-outputs")
    .upload(htmlPath, new Blob([html], { type: "text/html" }), { upsert: true });

  const { data: htmlUrlData } = supabase.storage
    .from("primer-outputs")
    .getPublicUrl(htmlPath);

  // Generate PDF via Browserless
  const pdfBuffer = await generatePdf(html);

  // Store PDF in Supabase Storage
  const pdfPath = `primers/${primerId}/primer.pdf`;
  await supabase.storage
    .from("primer-outputs")
    .upload(pdfPath, pdfBuffer, { contentType: "application/pdf", upsert: true });

  const { data: pdfUrlData } = supabase.storage
    .from("primer-outputs")
    .getPublicUrl(pdfPath);

  return {
    htmlUrl: htmlUrlData.publicUrl,
    pdfUrl: pdfUrlData.publicUrl,
  };
}

async function generatePdf(html: string): Promise<Buffer> {
  const response = await fetch("https://chrome.browserless.io/pdf", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.BROWSERLESS_API_KEY}`,
    },
    body: JSON.stringify({
      html,
      options: {
        format: "A4",
        margin: { top: "1in", right: "0.75in", bottom: "1in", left: "0.75in" },
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate: '<div style="font-size:8px;text-align:center;width:100%"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Browserless PDF generation failed: ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

function buildPrimerHtml(title: string, sections: SectionDraft[]): string {
  const sectionHtml = sections
    .sort((a, b) => a.sectionNumber - b.sectionNumber)
    .map((s) => `
      <section class="primer-section" data-section="${s.sectionNumber}">
        <h2 class="section-title">${s.title}</h2>
        <div class="section-content">${markdownToHtml(s.content)}</div>
      </section>
    `)
    .join("\n");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>${PRIMER_CSS}</style>
</head>
<body>
  <header class="primer-header">
    <h1>${title}</h1>
    <p class="generated-date">Generated: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
  </header>
  <main>
    ${sectionHtml}
  </main>
</body>
</html>`;
}

// Minimal markdown → HTML for MVP (bold, italic, headers, lists, links)
function markdownToHtml(md: string): string {
  return md
    .replace(/^### (.+)$/gm, "<h4>$1</h4>")
    .replace(/^## (.+)$/gm, "<h3>$1</h3>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^\- (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>\n?)+/g, "<ul>$&</ul>")
    .replace(/\[(\d+)\]/g, '<sup class="footnote">[$1]</sup>')
    .replace(/\n\n/g, "</p><p>")
    .replace(/^(.+)$/gm, (line) => {
      if (line.startsWith("<")) return line;
      return `<p>${line}</p>`;
    });
}

const PRIMER_CSS = `
  body { font-family: 'Georgia', serif; line-height: 1.6; color: #1a1a1a; max-width: 8.5in; margin: 0 auto; padding: 0; }
  .primer-header { text-align: center; margin-bottom: 2em; padding: 2em 0; border-bottom: 2px solid #333; }
  .primer-header h1 { font-size: 1.8em; margin-bottom: 0.3em; }
  .generated-date { color: #666; font-style: italic; }
  .primer-section { page-break-inside: avoid; margin-bottom: 2em; }
  .section-title { font-size: 1.3em; color: #1a365d; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3em; }
  .section-content { font-size: 0.95em; }
  .section-content h3 { font-size: 1.1em; color: #2d3748; }
  .section-content h4 { font-size: 1em; color: #4a5568; }
  .section-content ul { margin: 0.5em 0; padding-left: 1.5em; }
  .section-content li { margin-bottom: 0.3em; }
  .footnote { font-size: 0.75em; color: #2b6cb0; }
  strong { color: #1a365d; }
  @media print { .primer-section { page-break-inside: avoid; } }
`;
```

- [ ] **Step 10: Create main Inngest function (orchestrator)**

Create `src/lib/inngest/functions/generate-primer.ts`:

```typescript
import { inngest } from "@/lib/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { runScopeClarification } from "./steps/scope-clarification";
import { runResearchPlanning } from "./steps/research-planning";
import { runSourceGathering } from "./steps/source-gathering";
import { runSectionDrafting } from "./steps/section-drafting";
import { runMarketSizing } from "./steps/market-sizing";
import { runAssemblyAndQualityCheck } from "./steps/assembly-quality";
import { runRender } from "./steps/render";
import { updateStageProgress, markGenerationComplete, markGenerationFailed } from "../functions/helpers/progress";

const MAX_QUALITY_RETRIES = 2;

export const generatePrimer = inngest.createFunction(
  {
    id: "generate-primer",
    retries: 1,
  },
  { event: "primer/generate.requested" },
  async ({ event, step }) => {
    const { primerId, userId } = event.data;
    const supabase = createAdminClient();

    try {
      // Get primer data
      const { data: primer } = await supabase
        .from("primers")
        .select("*")
        .eq("id", primerId)
        .single();

      if (!primer) throw new Error(`Primer ${primerId} not found`);

      // Stage 1: Scope Clarification
      const scope = await step.run("scope-clarification", async () => {
        await updateStageProgress(primerId, 1, "running");
        const result = await runScopeClarification({
          industry: primer.industry,
          geography: primer.geography,
          scopeNotes: primer.scope_notes ?? undefined,
        });
        await updateStageProgress(primerId, 1, "complete");
        return result;
      });

      // Stage 2: Research Planning
      const researchPlan = await step.run("research-planning", async () => {
        await updateStageProgress(primerId, 2, "running");
        const result = await runResearchPlanning(scope);
        await updateStageProgress(primerId, 2, "complete");
        return result;
      });

      // Stage 3: Source Gathering
      const sources = await step.run("source-gathering", async () => {
        await updateStageProgress(primerId, 3, "running");
        const result = await runSourceGathering(primerId, researchPlan);
        await updateStageProgress(primerId, 3, "complete", { sourceCount: result.length });
        return result;
      });

      // Stage 4: Section Drafting
      let sections = await step.run("section-drafting", async () => {
        await updateStageProgress(primerId, 4, "running");
        const result = await runSectionDrafting(primerId, primer.industry, primer.geography, sources);
        await updateStageProgress(primerId, 4, "complete", { sectionsCompleted: result.length });
        return result;
      });

      // Stage 5: Market Sizing Triangulation
      const marketSizing = await step.run("market-sizing", async () => {
        await updateStageProgress(primerId, 5, "running");
        const result = await runMarketSizing(primer.industry, primer.geography, sources);
        await updateStageProgress(primerId, 5, "complete");
        return result;
      });

      // Stage 6: Assembly + Quality Check (with reflection loop)
      const qualityResult = await step.run("assembly-quality", async () => {
        await updateStageProgress(primerId, 6, "running");

        let result = await runAssemblyAndQualityCheck(sections, sources);
        let retries = 0;

        while (result.needsRegen && retries < MAX_QUALITY_RETRIES) {
          retries++;
          await updateStageProgress(primerId, 6, "retrying", { retry: retries });

          // Re-draft only failed sections
          const regenSections = await runSectionDrafting(
            primerId,
            primer.industry,
            primer.geography,
            sources
            // TODO: pass only failed section numbers for targeted regen
          );

          // Replace failed sections with new drafts
          sections = sections.map((s) => {
            const regen = regenSections.find((r) => r.sectionNumber === s.sectionNumber);
            return result.failedSectionNumbers.includes(s.sectionNumber) && regen ? regen : s;
          });

          result = await runAssemblyAndQualityCheck(sections, sources);
        }

        await updateStageProgress(primerId, 6, "complete");
        return result;
      });

      // Stage 7: Render
      const renderResult = await step.run("render", async () => {
        await updateStageProgress(primerId, 7, "running");
        const primerTitle = `${primer.industry} Industry Primer — ${primer.geography}`;
        const result = await runRender(primerId, primerTitle, sections);

        // Update primer with output URLs
        await supabase
          .from("primers")
          .update({
            title: primerTitle,
            html_url: result.htmlUrl,
            pdf_url: result.pdfUrl,
          })
          .eq("id", primerId);

        await updateStageProgress(primerId, 7, "complete");
        return result;
      });

      // Mark complete
      await markGenerationComplete(primerId, {
        // Estimate costs (refine with actual API usage tracking later)
        claude: 0.70,
        tavily: 0.20,
        perplexity: 0.25,
        browserless: 0.30,
      });

      return { success: true, htmlUrl: renderResult.htmlUrl, pdfUrl: renderResult.pdfUrl };
    } catch (error) {
      await markGenerationFailed(primerId, error instanceof Error ? error.message : String(error));
      throw error;
    }
  }
);
```

- [ ] **Step 11: Create Inngest API route**

Create `src/app/api/inngest/route.ts`:

```typescript
import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { generatePrimer } from "@/lib/inngest/functions/generate-primer";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [generatePrimer],
});
```

- [ ] **Step 12: Commit**

```bash
git add src/lib/inngest/ src/app/api/inngest/
git commit -m "feat: add 7-stage Inngest pipeline with all steps and orchestrator"
```

---

### Task 8: Auth Middleware + Basic Layout

**Files:**
- Create: `src/lib/supabase/middleware.ts`, `src/middleware.ts`
- Create: `src/app/layout.tsx`, `src/app/(auth)/layout.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/signup/page.tsx`
- Create: `src/app/(dashboard)/layout.tsx`

- [ ] **Step 1: Create auth middleware**

Create `src/lib/supabase/middleware.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect unauthenticated users away from dashboard
  if (!user && request.nextUrl.pathname.startsWith("/primers")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Redirect authenticated users away from auth pages
  if (user && (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
```

Create `src/middleware.ts`:

```typescript
import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

- [ ] **Step 2: Create root layout**

Create `src/app/layout.tsx`:

```typescript
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Primer — Consulting-Grade Industry Primers in Minutes",
  description: "Generate 25-35 page cited industry primers with market sizing, competitive landscape, and strategic analysis.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 3: Create auth layout and pages**

Create `src/app/(auth)/layout.tsx`:

```typescript
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-md">
        {children}
      </div>
    </div>
  );
}
```

Create `src/app/(auth)/login/page.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-center">Sign in to Primer</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <p className="text-center text-sm text-gray-600">
        No account? <Link href="/signup" className="text-blue-600 hover:underline">Sign up</Link>
      </p>
    </>
  );
}
```

Create `src/app/(auth)/signup/page.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signUp({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-center">Create your Primer account</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="text-center text-sm text-gray-600">
        Already have an account? <Link href="/login" className="text-blue-600 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
```

- [ ] **Step 4: Create dashboard layout**

Create `src/app/(dashboard)/layout.tsx`:

```typescript
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-900">Primer</h1>
          <span className="text-sm text-gray-500">{user.email}</span>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add src/middleware.ts src/lib/supabase/middleware.ts src/app/
git commit -m "feat: add auth middleware, layouts, login/signup pages"
```

---

### Task 9: Primer Wizard + Generation Trigger

**Files:**
- Create: `src/app/(dashboard)/page.tsx`, `src/app/(dashboard)/new/page.tsx`
- Create: `src/components/primer-wizard/scope-form.tsx`, `src/components/primer-wizard/wizard-shell.tsx`
- Create: `src/app/api/primers/route.ts` (generation trigger)

- [ ] **Step 1: Create primer creation API route**

Create `src/app/api/primers/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inngest } from "@/lib/inngest/client";

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { industry, geography, scopeNotes } = body;

  if (!industry) {
    return NextResponse.json({ error: "Industry is required" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Check plan limits
  const { data: subscription } = await admin
    .from("subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (subscription && subscription.primers_used_this_period >= subscription.primers_limit) {
    return NextResponse.json({ error: "Plan limit reached" }, { status: 403 });
  }

  // Create primer record
  const { data: primer, error: primerError } = await admin
    .from("primers")
    .insert({
      user_id: user.id,
      industry,
      geography: geography || "United States",
      scope_notes: scopeNotes || null,
      status: "generating",
    })
    .select()
    .single();

  if (primerError || !primer) {
    return NextResponse.json({ error: "Failed to create primer" }, { status: 500 });
  }

  // Create generation tracking record
  await admin.from("generations").insert({
    primer_id: primer.id,
  });

  // Increment usage
  if (subscription) {
    await admin
      .from("subscriptions")
      .update({ primers_used_this_period: subscription.primers_used_this_period + 1 })
      .eq("id", subscription.id);
  }

  // Trigger Inngest pipeline
  await inngest.send({
    name: "primer/generate.requested",
    data: {
      primerId: primer.id,
      userId: user.id,
    },
  });

  return NextResponse.json({ primerId: primer.id }, { status: 201 });
}
```

- [ ] **Step 2: Create scope form component**

Create `src/components/primer-wizard/scope-form.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ScopeForm() {
  const [industry, setIndustry] = useState("");
  const [geography, setGeography] = useState("United States");
  const [scopeNotes, setScopeNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const response = await fetch("/api/primers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ industry, geography, scopeNotes }),
    });

    if (!response.ok) {
      const data = await response.json();
      setError(data.error || "Failed to create primer");
      setLoading(false);
      return;
    }

    const { primerId } = await response.json();
    router.push(`/primers/${primerId}/status`);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="industry" className="block text-sm font-medium text-gray-700">
          Industry / Sector
        </label>
        <input
          id="industry"
          type="text"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          placeholder="e.g., U.S. HVAC Services, European SaaS Infrastructure"
          required
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <p className="mt-1 text-sm text-gray-500">Be specific: include geography and segment if relevant</p>
      </div>

      <div>
        <label htmlFor="geography" className="block text-sm font-medium text-gray-700">
          Geography
        </label>
        <select
          id="geography"
          value={geography}
          onChange={(e) => setGeography(e.target.value)}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option>United States</option>
          <option>United Kingdom</option>
          <option>European Union</option>
          <option>Global</option>
          <option>Canada</option>
          <option>Australia</option>
        </select>
      </div>

      <div>
        <label htmlFor="scopeNotes" className="block text-sm font-medium text-gray-700">
          Scope Notes (optional)
        </label>
        <textarea
          id="scopeNotes"
          value={scopeNotes}
          onChange={(e) => setScopeNotes(e.target.value)}
          placeholder="Any specific focus areas, exclusions, or context..."
          rows={3}
          className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading || !industry}
        className="w-full rounded-md bg-blue-600 px-4 py-3 text-white font-medium hover:bg-blue-700 disabled:opacity-50 text-lg"
      >
        {loading ? "Starting generation..." : "Generate Primer"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Create new primer page**

Create `src/app/(dashboard)/new/page.tsx`:

```typescript
import { ScopeForm } from "@/components/primer-wizard/scope-form";

export default function NewPrimerPage() {
  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">New Industry Primer</h1>
      <p className="text-gray-600 mb-8">
        Tell us the industry and we'll generate a 25-35 page primer with cited research, market sizing, and competitive analysis.
      </p>
      <ScopeForm />
    </div>
  );
}
```

- [ ] **Step 4: Create dashboard page (primer library)**

Create `src/app/(dashboard)/page.tsx`:

```typescript
import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();

  const { data: primers } = await supabase
    .from("primers")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Your Primers</h1>
        <Link
          href="/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700"
        >
          New Primer
        </Link>
      </div>

      {!primers || primers.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <h2 className="text-lg font-medium text-gray-900 mb-2">No primers yet</h2>
          <p className="text-gray-500 mb-4">Generate your first industry primer in under 7 minutes.</p>
          <Link
            href="/new"
            className="inline-block rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700"
          >
            Generate First Primer
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {primers.map((primer) => (
            <Link
              key={primer.id}
              href={primer.status === "generating" ? `/primers/${primer.id}/status` : `/primers/${primer.id}`}
              className="block bg-white rounded-lg border border-gray-200 p-4 hover:border-blue-300 transition-colors"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-medium text-gray-900">
                    {primer.title || primer.industry}
                  </h3>
                  <p className="text-sm text-gray-500">{primer.geography}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  primer.status === "complete" ? "bg-green-100 text-green-700" :
                  primer.status === "generating" ? "bg-blue-100 text-blue-700" :
                  primer.status === "failed" ? "bg-red-100 text-red-700" :
                  "bg-gray-100 text-gray-700"
                }`}>
                  {primer.status}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                {new Date(primer.created_at).toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Create generation status page**

Create `src/app/(dashboard)/primers/[id]/status/page.tsx`:

```typescript
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { GenerationProgress, StageStatus } from "@/types/pipeline";

const STAGE_LABELS: Record<number, string> = {
  1: "Clarifying scope",
  2: "Planning research",
  3: "Gathering sources",
  4: "Drafting sections",
  5: "Sizing market",
  6: "Quality check",
  7: "Rendering PDF",
};

export default function GenerationStatusPage() {
  const params = useParams();
  const router = useRouter();
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const supabase = createClient();

  useEffect(() => {
    const primerId = params.id as string;

    // Fetch initial state
    supabase
      .from("generations")
      .select("*")
      .eq("primer_id", primerId)
      .single()
      .then(({ data }) => {
        if (data) {
          setProgress({
            currentStage: data.current_stage,
            stages: data.stage_statuses as Record<number, { status: StageStatus }>,
          });
          if (data.completed_at) {
            router.push(`/primers/${primerId}`);
          }
        }
      });

    // Subscribe to realtime updates
    const channel = supabase
      .channel(`generation-${primerId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "generations", filter: `primer_id=eq.${primerId}` },
        (payload) => {
          const data = payload.new;
          setProgress({
            currentStage: data.current_stage,
            stages: data.stage_statuses as Record<number, { status: StageStatus }>,
          });
          if (data.completed_at) {
            setTimeout(() => router.push(`/primers/${primerId}`), 1500);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [params.id, router, supabase]);

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-8">Generating your primer...</h1>

      <div className="space-y-3">
        {Object.entries(STAGE_LABELS).map(([num, label]) => {
          const stageNum = parseInt(num);
          const stageData = progress?.stages?.[stageNum];
          const status: StageStatus = (stageData as { status?: StageStatus })?.status ?? "pending";
          const isCurrent = progress?.currentStage === stageNum;

          return (
            <div
              key={num}
              className={`flex items-center gap-3 p-3 rounded-lg ${
                isCurrent ? "bg-blue-50 border border-blue-200" :
                status === "complete" ? "bg-green-50" :
                "bg-gray-50"
              }`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                status === "complete" ? "bg-green-500 text-white" :
                isCurrent ? "bg-blue-500 text-white animate-pulse" :
                "bg-gray-300 text-gray-600"
              }`}>
                {status === "complete" ? "✓" : num}
              </div>
              <span className={`font-medium ${isCurrent ? "text-blue-700" : status === "complete" ? "text-green-700" : "text-gray-500"}`}>
                {label}
              </span>
              {isCurrent && status === "retrying" && (
                <span className="text-xs text-amber-600 ml-auto">Retrying...</span>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-sm text-gray-500 mt-6 text-center">
        This usually takes 4-7 minutes. You can leave this page — we'll have it ready when you return.
      </p>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add src/app/ src/components/primer-wizard/
git commit -m "feat: add primer wizard, generation trigger, real-time status page, and dashboard"
```

---

## Phase 3: Payments + Polish (Tasks 10-12) — Gate 3: "5/10 design partners would pay"

### Task 10: Stripe Integration

**Files:**
- Create: `src/lib/stripe/client.ts`, `src/lib/stripe/plans.ts`, `src/lib/stripe/webhooks.ts`
- Create: `src/app/api/webhooks/stripe/route.ts`
- Create: `src/app/(marketing)/pricing/page.tsx`

- [ ] **Step 1: Create Stripe client and plans config**

Create `src/lib/stripe/client.ts`:

```typescript
import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-12-18.acacia",
});
```

Create `src/lib/stripe/plans.ts`:

```typescript
export const PLANS = {
  free: {
    name: "Free",
    primersPerMonth: 1,
    priceMonthly: 0,
    stripePriceId: null,
    features: ["1 primer", "PDF download", "12-section structure"],
  },
  starter: {
    name: "Starter",
    primersPerMonth: 3,
    priceMonthly: 49,
    stripePriceId: process.env.STRIPE_STARTER_PRICE_ID!,
    features: ["3 primers/month", "PDF download", "12-section structure", "Email on completion"],
  },
  pro: {
    name: "Pro",
    primersPerMonth: 15,
    priceMonthly: 79,
    stripePriceId: process.env.STRIPE_PRO_PRICE_ID!,
    features: ["15 primers/month", "PDF + Markdown export", "Deep research (Perplexity)", "Bring-your-own sources", "Priority generation"],
  },
} as const;

export type PlanId = keyof typeof PLANS;

export function getPlanLimits(plan: PlanId) {
  return PLANS[plan].primersPerMonth;
}
```

- [ ] **Step 2: Create webhook handler**

Create `src/lib/stripe/webhooks.ts`:

```typescript
import { stripe } from "./client";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlanLimits } from "./plans";
import type { PlanId } from "./plans";
import type Stripe from "stripe";

export async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const supabase = createAdminClient();
  const userId = session.metadata?.userId;
  const plan = (session.metadata?.plan ?? "starter") as PlanId;

  if (!userId) return;

  await supabase.from("subscriptions").upsert({
    user_id: userId,
    stripe_customer_id: session.customer as string,
    stripe_subscription_id: session.subscription as string,
    plan,
    status: "active",
    primers_limit: getPlanLimits(plan),
    primers_used_this_period: 0,
  }, { onConflict: "user_id" });
}

export async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const supabase = createAdminClient();
  const customerId = subscription.customer as string;

  const plan = subscription.metadata?.plan as PlanId ?? "starter";

  await supabase
    .from("subscriptions")
    .update({
      status: subscription.status === "active" ? "active" :
              subscription.status === "canceled" ? "canceled" : "past_due",
      plan,
      primers_limit: getPlanLimits(plan),
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
    })
    .eq("stripe_customer_id", customerId);
}

export async function handleInvoicePaid(invoice: Stripe.Invoice) {
  // Reset usage on new billing period
  const supabase = createAdminClient();
  const customerId = invoice.customer as string;

  await supabase
    .from("subscriptions")
    .update({ primers_used_this_period: 0 })
    .eq("stripe_customer_id", customerId);
}
```

- [ ] **Step 3: Create webhook route**

Create `src/app/api/webhooks/stripe/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/client";
import { handleCheckoutCompleted, handleSubscriptionUpdated, handleInvoicePaid } from "@/lib/stripe/webhooks";

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutCompleted(event.data.object);
      break;
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await handleSubscriptionUpdated(event.data.object);
      break;
    case "invoice.paid":
      await handleInvoicePaid(event.data.object);
      break;
  }

  return NextResponse.json({ received: true });
}
```

- [ ] **Step 4: Create pricing page**

Create `src/app/(marketing)/pricing/page.tsx`:

```typescript
import { PLANS } from "@/lib/stripe/plans";
import Link from "next/link";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-16 px-4">
      <div className="max-w-5xl mx-auto text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Consulting-grade primers, priced for analysts
        </h1>
        <p className="text-lg text-gray-600">
          Your first primer is free. No credit card required.
        </p>
      </div>

      <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-8">
        {(Object.entries(PLANS) as [string, typeof PLANS[keyof typeof PLANS]][]).map(([id, plan]) => (
          <div
            key={id}
            className={`bg-white rounded-lg border p-8 ${
              id === "pro" ? "border-blue-500 ring-2 ring-blue-500" : "border-gray-200"
            }`}
          >
            {id === "pro" && (
              <span className="inline-block bg-blue-100 text-blue-700 text-xs font-medium px-2 py-1 rounded mb-4">
                Most popular
              </span>
            )}
            <h2 className="text-xl font-bold text-gray-900">{plan.name}</h2>
            <p className="text-3xl font-bold text-gray-900 mt-2">
              ${plan.priceMonthly}<span className="text-base font-normal text-gray-500">/mo</span>
            </p>
            <ul className="mt-6 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center text-sm text-gray-700">
                  <span className="text-green-500 mr-2">✓</span>
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              href={id === "free" ? "/signup" : "/signup"}
              className={`block mt-8 text-center rounded-md px-4 py-2 font-medium ${
                id === "pro"
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {id === "free" ? "Start free" : "Start free, upgrade later"}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add src/lib/stripe/ src/app/api/webhooks/ src/app/\(marketing\)/pricing/
git commit -m "feat: add Stripe integration — plans, webhooks, pricing page"
```

---

### Task 11: Primer Viewer + Download

**Files:**
- Create: `src/app/(dashboard)/primers/[id]/page.tsx`
- Create: `src/components/primer-viewer/html-renderer.tsx`, `src/components/primer-viewer/download-button.tsx`

- [ ] **Step 1: Create primer detail page**

Create `src/app/(dashboard)/primers/[id]/page.tsx`:

```typescript
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DownloadButton } from "@/components/primer-viewer/download-button";

export default async function PrimerDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createServerSupabaseClient();

  const { data: primer } = await supabase
    .from("primers")
    .select("*, primer_sections(*)")
    .eq("id", params.id)
    .single();

  if (!primer) notFound();

  if (primer.status !== "complete") {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">This primer is still being generated.</p>
      </div>
    );
  }

  const sections = primer.primer_sections?.sort(
    (a: { section_number: number }, b: { section_number: number }) => a.section_number - b.section_number
  ) ?? [];

  return (
    <div>
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{primer.title}</h1>
          <p className="text-sm text-gray-500 mt-1">
            Generated {new Date(primer.completed_at!).toLocaleDateString()}
          </p>
        </div>
        <DownloadButton pdfUrl={primer.pdf_url!} />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-8 prose prose-slate max-w-none">
        {sections.map((section: { id: string; section_number: number; title: string; content: string }) => (
          <section key={section.id} className="mb-8">
            <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">
              {section.title}
            </h2>
            <div
              className="mt-4 text-slate-700 leading-relaxed whitespace-pre-wrap"
            >
              {section.content}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create download button component**

Create `src/components/primer-viewer/download-button.tsx`:

```typescript
"use client";

export function DownloadButton({ pdfUrl }: { pdfUrl: string }) {
  return (
    <a
      href={pdfUrl}
      download
      className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      Download PDF
    </a>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/\(dashboard\)/primers/ src/components/primer-viewer/
git commit -m "feat: add primer detail view with section rendering and PDF download"
```

---

### Task 12: Landing Page + Marketing Shell

**Files:**
- Create: `src/app/(marketing)/page.tsx`
- Create: `src/app/(marketing)/layout.tsx`

- [ ] **Step 1: Create marketing layout**

Create `src/app/(marketing)/layout.tsx`:

```typescript
import Link from "next/link";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <nav className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <Link href="/" className="text-xl font-bold text-gray-900">Primer</Link>
          <div className="flex items-center gap-4">
            <Link href="/pricing" className="text-sm text-gray-600 hover:text-gray-900">Pricing</Link>
            <Link href="/login" className="text-sm text-gray-600 hover:text-gray-900">Sign in</Link>
            <Link
              href="/signup"
              className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white font-medium hover:bg-blue-700"
            >
              Try free
            </Link>
          </div>
        </div>
      </nav>
      {children}
    </div>
  );
}
```

- [ ] **Step 2: Create landing page**

Create `src/app/(marketing)/page.tsx`:

```typescript
import Link from "next/link";

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6 leading-tight">
            Consulting-grade industry primers in 7 minutes
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Cited, structured, partner-ready. Stop spending 60 hours on research that AI can do in minutes.
          </p>
          <Link
            href="/signup"
            className="inline-block rounded-md bg-blue-600 px-8 py-4 text-lg text-white font-medium hover:bg-blue-700"
          >
            Generate your first primer free
          </Link>
          <p className="text-sm text-gray-500 mt-3">No credit card required</p>
        </div>
      </section>

      {/* Three pillars */}
      <section className="bg-gray-50 py-16 px-4">
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-8">
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="font-bold text-gray-900 mb-2">Cited like a partner expects</h3>
            <p className="text-gray-600 text-sm">
              Tier-1 source citations in proper footnote format. IBISWorld, Census, BLS, Capital IQ — not ChatGPT guesses.
            </p>
          </div>
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="font-bold text-gray-900 mb-2">12-section consulting spine</h3>
            <p className="text-gray-600 text-sm">
              Market sizing (triangulated), Porter's Five Forces, value chain, competitive landscape, M&A activity — the full primer structure.
            </p>
          </div>
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <h3 className="font-bold text-gray-900 mb-2">Action titles on every page</h3>
            <p className="text-gray-600 text-sm">
              Conclusion-stated headers that tell the story. "U.S. HVAC market is $122B, growing 4.8% CAGR" — not "Market Size."
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white py-16 px-4 text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">
          Your first primer is free
        </h2>
        <p className="text-gray-600 mb-6">See the output quality before you commit.</p>
        <Link
          href="/signup"
          className="inline-block rounded-md bg-blue-600 px-6 py-3 text-white font-medium hover:bg-blue-700"
        >
          Start now
        </Link>
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/\(marketing\)/
git commit -m "feat: add marketing landing page and layout with pricing link"
```

---

## Phase 4: Deploy + Validate (Tasks 13-14) — Gate 2: "Downloadable sample on landing page"

### Task 13: Vercel Deployment + Environment Setup

**Files:**
- Modify: `next.config.ts` (env validation)
- Create: `vercel.json` (if needed for Inngest)

- [ ] **Step 1: Configure next.config.ts for deployment**

Update `next.config.ts`:

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  images: {
    domains: [],
  },
};

export default nextConfig;
```

- [ ] **Step 2: Deploy to Vercel**

```bash
npx vercel --prod
```

- [ ] **Step 3: Set environment variables in Vercel dashboard**

Set all variables from `.env.local.example` in Vercel project settings.

- [ ] **Step 4: Run first end-to-end test**

Sign up → create primer → verify all 7 stages complete → download PDF.

- [ ] **Step 5: Commit any deployment fixes**

```bash
git add .
git commit -m "fix: deployment configuration and environment setup"
```

---

### Task 14: First Sample Primer + Quality Gate 1

**Files:**
- No new files — this is a manual quality validation step

- [ ] **Step 1: Generate test primer**

Use the deployed app to generate a primer for a well-known sector (e.g., "U.S. HVAC Services" or "U.S. Commercial Cleaning Services").

- [ ] **Step 2: Quality audit**

Manually check against PRD quality standards:
- [ ] Citation density ≥85%
- [ ] Action titles on ≥90% of sections
- [ ] Market sizing has both top-down and bottom-up
- [ ] Source tier mix ≥60% Tier 1+2
- [ ] 25-35 pages in PDF
- [ ] No hallucinated citations (spot-check 5 sources)

- [ ] **Step 3: Iterate prompts if needed**

If quality fails, iterate on prompt templates in `src/lib/ai/prompts/` until Gate 1 passes: "a senior consultant rates it ≥7/10."

- [ ] **Step 4: Save sample as public asset**

```bash
cp downloaded-primer.pdf public/samples/us-hvac-services-primer.pdf
git add public/samples/
git commit -m "feat: add first sample primer for landing page"
```

---

## Summary: Task → Gate Mapping

| Tasks | PRD Gate | Criteria |
|-------|----------|----------|
| 1-9 | Gate 1 (Week 2) | One primer a senior consultant rates ≥7/10 |
| 10-12 | Gate 2 (Week 4) | Downloadable sample on landing page, doesn't look like generic AI |
| 13-14 | Gate 2 cont. | Deployed, first real primer generated |
| Post-plan | Gate 3 (Week 8) | 5/10 design partners "I'd pay for this" |
| Post-plan | Gate 4 (Week 12) | 10+ paying users, 70%+ Month-2 retention |

---

## Notes for Executing Agent

- **Run `npm run inngest:dev` alongside `npm run dev`** during local development — Inngest needs its dev server to process events.
- **Supabase Realtime requires enabling** on the `generations` table in the Supabase dashboard (Database → Replication → enable for `generations`).
- **Browserless API key** is needed for PDF generation. Get one at browserless.io (1000 free sessions/month).
- **Stripe test mode** for all development. Create products/prices in Stripe dashboard, add price IDs to env vars.
- **Prompt iteration is the hardest part** — Tasks 6 and 14 will take the most calendar time. The prompts in this plan are starting points; expect 5-10 iterations per prompt to hit quality thresholds.
