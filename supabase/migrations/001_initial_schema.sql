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

CREATE TABLE public.primer_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primer_id UUID NOT NULL REFERENCES public.primers(id) ON DELETE CASCADE,
  source_id UUID NOT NULL REFERENCES public.sources(id) ON DELETE CASCADE,
  section_number INTEGER NOT NULL,
  claim_text TEXT,
  footnote_number INTEGER NOT NULL,
  UNIQUE(primer_id, source_id, section_number, footnote_number)
);

CREATE TABLE public.generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primer_id UUID NOT NULL REFERENCES public.primers(id) ON DELETE CASCADE,
  inngest_run_id TEXT,
  current_stage INTEGER NOT NULL DEFAULT 1 CHECK (current_stage BETWEEN 1 AND 7),
  stage_statuses JSONB NOT NULL DEFAULT '{"1":"pending","2":"pending","3":"pending","4":"pending","5":"pending","6":"pending","7":"pending"}'::jsonb,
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
