ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primer_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primer_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own subscription"
  ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users read own primers"
  ON public.primers FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users insert own primers"
  ON public.primers FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users read own primer sections"
  ON public.primer_sections FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.primers WHERE primers.id = primer_sections.primer_id AND primers.user_id = auth.uid()));

CREATE POLICY "Sources are readable"
  ON public.sources FOR SELECT USING (true);

CREATE POLICY "Users read own primer sources"
  ON public.primer_sources FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.primers WHERE primers.id = primer_sources.primer_id AND primers.user_id = auth.uid()));

CREATE POLICY "Users read own generations"
  ON public.generations FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.primers WHERE primers.id = generations.primer_id AND primers.user_id = auth.uid()));
