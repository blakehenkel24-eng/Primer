# Codex Task: Autoresearch Improvement Loop for Section Drafting (Stage 5)

> **Hand this entire file to Codex as the task brief.** It is self-contained: it tells you what to optimize, how to measure, what you may change, how to iterate, and how to know when to stop.

---

## 1. Goal

Improve the quality of **stage 5 (section drafting)** in this repo's primer generation pipeline. Hold stages 1-4 (scope, research planning, source gathering, market sizing) and stages 6-7 (assembly/render) constant.

The 12 section drafts are produced in parallel by `src/lib/inngest/functions/steps/section-drafting.ts`, driven by the prompt scaffolding in `src/lib/ai/prompts/section-drafting.ts` and constrained by the schema in `src/lib/ai/schemas/section.ts`. That is the surface area you are optimizing.

You are running an **automated improvement loop**: generate → judge → diagnose → patch → re-generate → compare → keep or revert → commit. Continue until the stop criteria in §7 are met.

---

## 2. Quality bar — the only thing that defines "better"

A primer section is graded against the **Primer Quality Scorecard** below, which is taken verbatim from PRD §3.3 and Appendix C. Do not invent new dimensions; do not drop dimensions. The product's wedge depends on these specific dimensions, not on generic "writing quality."

| Dimension | Pass threshold | Operational definition |
|---|---|---|
| **Action title compliance** | ≥90% | The section title (and any sub-headings) state a conclusion, not a topic. Test: if the body is removed, the title alone should still tell a partner the finding. "Market Sizing" fails. "U.S. HVAC services market is $122B, growing 4.8% CAGR through 2028" passes. |
| **Citation density** | ≥85% | Of substantive claims (numbers, named entities, dated events, trend statements, market-share figures), the share carrying an inline `[N]` footnote. |
| **Source tier mix** | ≥60% T1+T2 | Citations resolve to sources tagged Tier 1 (IBISWorld, Cap IQ, Bloomberg, S&P, Euromonitor, named IB research) or Tier 2 (BLS, Census, FRED, named regulators, SEC filings, named industry associations). Tier 3 (Statista, trade press, general news) is acceptable for trend illustration only, never for sizing. |
| **Triangulation present** (Section 3 only) | 100% | Section 3 must contain both top-down and bottom-up sizing AND an explicit reconciliation of the gap. |
| **Hallucination rate** | <2% | Of cited claims, the share where the cited source does not actually support the claim. Sample-audited. |
| **Section completeness** | 100% | All required sub-points for the section type are present. No "insufficient data" placeholders that a real analyst would have triangulated around. |
| **Narrative coherence** | Pass/fail | Reading only the 12 section titles top-to-bottom tells one coherent story about the industry. Titles do not contradict each other; they build. |
| **Portability** | Pass/fail | At least three assets (a table, a chart spec, a player profile, a value-chain stage description) could be lifted into a partner's deck unmodified. |
| **Voice — no AI tells** | Pass/fail | No hedging-tic stacking ("appears to", "may suggest", "could indicate" in close succession). No generic transitions ("In conclusion," "Moving forward,"). No em-dash addiction. No sycophancy. No "key players include X, Y, Z" lists without differentiation. No "growing rapidly" without a rate. |
| **Calibrated humility** | Pass/fail | When data is genuinely thin (e.g., private mid-market revenue), the section says so and triangulates from disclosed proxies, rather than fabricating precision. |

The first six dimensions are **gates** (numeric thresholds). The last four are **judgments** (pass/fail). All ten feed the LLM judge.

---

## 3. Repo orientation — what to read first

Read these files before touching anything else. Do not skip this step.

| Path | Why |
|---|---|
| `docs/Primer_PRD_v1.0.md` (or the .docx at repo root) | Ground truth on the three non-negotiables (§4.2) and scorecard (Appendix C). |
| `src/lib/ai/prompts/section-drafting.ts` | The system + user prompt builder you are optimizing. |
| `src/lib/ai/schemas/section.ts` | The structured-output contract. Schema changes ripple to renderer — see §6 guardrails. |
| `src/lib/inngest/functions/steps/section-drafting.ts` | The orchestration: parallel batches of 3, prior-section context, market-sizing handoff for Section 3. |
| `src/lib/ai/prompts/quality-check.ts` + `src/lib/ai/schemas/quality-report.ts` | The seed of the LLM judge. You will harden these into the eval harness. |
| `src/types/primer.ts` | `SECTION_ORDER` and `SectionType` — the 12 sections you are grading. |
| `src/lib/ai/anthropic.ts` | `callClaudeStructured` and any retry/cost wrappers. |
| `src/lib/research/source-classifier.ts` | How sources get their tier — needed for the tier-mix check. |

---

## 4. Build the eval harness first (one-time setup)

Before any improvement iteration, build a **reproducible, deterministic-where-possible** harness at `tests/evals/section-drafting/`. This is the single most important step. Bad harness = bad loop.

### 4.1 Fixtures

Create five fixture bundles at `tests/evals/section-drafting/fixtures/`, each representing a research bundle that section-drafting would receive:

```
fixtures/
  hvac-services-us/
    industry.json           // { industry, geography, naics }
    sources.json            // GatheredSource[] — the full evidence base
    market-sizing.json      // MarketSizing result from stage 4
  behavioral-health-us/
  mep-engineering-us/
  industrial-distribution-us/
  specialty-cdd-us/
```

These five sectors are chosen to span tier-1 source availability (HVAC, industrial distribution = rich data; behavioral health, specialty CDD = sparser data, harder triangulation). Generate the fixtures by running stages 1-4 of the pipeline once for each sector, then snapshotting the outputs to disk. Do not regenerate fixtures during the improvement loop — fixtures are the frozen variable.

### 4.2 Runner

`tests/evals/section-drafting/run.ts` should:

1. For each fixture, invoke the existing `runSectionDrafting()` function (or a thin extraction of it that accepts an in-memory source bundle and bypasses Supabase persistence).
2. Capture all 12 `SectionDraft` outputs per fixture, plus latency and token cost per section.
3. Write the raw outputs to `tests/evals/section-drafting/runs/<run-id>/<fixture>/section-N.json` and a `manifest.json` with run metadata (git SHA, prompt hash, model id, timestamp, total cost).

### 4.3 Judge

`tests/evals/section-drafting/judge.ts` implements the LLM-as-judge against the §2 scorecard. Use Claude Sonnet 4.6 (same as drafting — but force a different system prompt) or Opus 4.6 if cost permits; pick one and hold it constant across iterations. Switching judges mid-loop invalidates comparisons.

The judge takes one `SectionDraft` plus the source bundle (so it can verify citations resolve) and returns:

```ts
type JudgeVerdict = {
  sectionNumber: number;
  scores: {
    actionTitleCompliance: { pass: boolean; reasoning: string };
    citationDensity: { value: number; pass: boolean };
    sourceTierMix: { t1: number; t2: number; t3: number; pass: boolean };
    triangulation: { pass: boolean | "n/a"; reasoning: string }; // n/a for sections ≠ 3
    hallucinationRate: { value: number; pass: boolean; failing_claims: string[] };
    completeness: { pass: boolean; missing: string[] };
    narrativeCoherence: { pass: boolean; reasoning: string }; // graded at primer level, not section
    portability: { pass: boolean; portable_assets: string[] };
    voice: { pass: boolean; ai_tells: string[] };
    calibratedHumility: { pass: boolean; reasoning: string };
  };
  overall: "pass" | "fail";
  topFix: string; // single highest-leverage edit
};
```

Run the judge **three times per section** with temperature 0 and take majority vote on pass/fail and mean on numeric scores. This is the cheapest variance-reduction technique and surfaces judge instability.

Aggregate at the primer level (`PrimerVerdict`) and run level (`RunVerdict`). The run-level scorecard is what you optimize.

### 4.4 Calibration step (do this once)

Before iterating, run the judge against the **current baseline** prompts and write `tests/evals/section-drafting/baseline.json`. Then ask the user (founder) to spot-grade 5-10 random sections from the baseline against the same scorecard. If the judge's pass/fail disagrees with the founder on >20% of sections, stop and tune the judge prompt before iterating on section drafting. **An uncalibrated judge will optimize you toward the wrong thing.**

Record the calibration result in `tests/evals/section-drafting/calibration.md` with the disagreements enumerated.

---

## 5. The improvement loop

Once the harness exists and the judge is calibrated, run this loop:

```
LOOP:
  1. Read latest run verdict. Identify the lowest-scoring dimension across the
     5 fixtures × 12 sections. That is the target for this iteration.
  2. Read the failing sections' bodies and judge reasoning. Form a hypothesis:
     "The drafting prompt fails on <dimension> because <specific cause>."
     Write the hypothesis to docs/codex-iteration-log.md before changing code.
  3. Make the smallest change that addresses the hypothesis. See §6 for what's
     in scope. Common changes:
       - Tighten or expand a clause in SECTION_DRAFTING_SYSTEM
       - Add a few-shot example to buildSectionDraftingPrompt for the worst section
       - Adjust schema to force a field that the judge says is missing
       - Change how prior-section context is summarized for narrative coherence
       - Change how sources are filtered/ordered before being passed in
       - Per-section-type prompt specialization (rare, do only when one section
         persistently fails for a structural reason)
  4. Run the harness end-to-end on all 5 fixtures. This is ~60 LLM calls (12
     sections × 5 fixtures), so budget ~$3-6 per iteration at current pricing.
  5. Compare to baseline / previous run. ACCEPT the change iff:
       - Overall pass rate increased OR held steady
       - The target dimension's score increased
       - No dimension regressed by more than 5 percentage points
     Otherwise REVERT (git restore the changed files).
  6. If ACCEPTED: commit with message
       "section-drafting: <hypothesis>; <dim> +X.X pp; overall +Y.Y pp"
     and append a row to docs/codex-iteration-log.md with:
     iteration #, hypothesis, files changed, scorecard delta, accept/revert.
  7. Goto 1 unless stop criteria (§7) met.
```

**One hypothesis per iteration.** Compounding changes makes attribution impossible. If you find yourself wanting to change five things, do five iterations.

---

## 6. What you may change, with guardrails

| Layer | Allowed | Notes |
|---|---|---|
| `src/lib/ai/prompts/section-drafting.ts` | Yes, freely | Primary surface. System prompt, user-prompt builder, few-shots. |
| `src/lib/ai/schemas/section.ts` | Yes, with care | Schema changes propagate to the renderer (`steps/render.ts`) and DB persistence. If you change the schema, also update the renderer and write a brief note in the commit. Add a test that renders an old draft under the new schema (or skip the schema change). |
| `src/lib/inngest/functions/steps/section-drafting.ts` | Yes | Batch size, prior-section context window, source filtering, retries. Avoid changing the public function signature unless the eval runner is updated in lockstep. |
| Source filtering / dedup logic (`steps/source-gathering.ts`) | Yes if the judge says drafts fail because sources are wrong | But this leaves stage 5 territory. Prefer to fix at the drafting layer first. Commit message should make it explicit when you cross stages. |
| Model selection (Sonnet → Opus, etc.) per stage | Yes, sparingly | A model swap is a legitimate experiment but it changes COGS — flag it in the commit and quantify the cost delta. |
| `tests/evals/section-drafting/judge.ts` | **No, after calibration** | Touching the judge mid-loop invalidates all prior comparisons. If you believe the judge is wrong, stop the loop, document the disagreement, and ask the founder. |
| `tests/evals/section-drafting/fixtures/*` | **No** | Fixtures are frozen for the duration of the loop. |

**Branch hygiene:** work on a branch named `codex/section-drafting-loop-<date>`. One commit per accepted iteration. Push after every 5 accepted iterations or every 10 iterations total, whichever comes first, so the founder can review the running log.

**Cost discipline:** before each run, log estimated cost. If a single iteration is projected to cost more than $10, stop and ask. If cumulative loop cost exceeds $100, stop and ask.

---

## 7. Stop criteria

Stop the loop and produce the summary in §8 when any one of the following is true:

1. **All five fixtures hit `overall: pass` for all 12 sections.** Ship it.
2. **Three consecutive iterations have been REVERTED** (no improvement is being found). Local optimum; ask the founder for guidance on whether to expand scope (§6 — touch upstream stages) or stop.
3. **The target dimension has been stuck within ±1 pp for three iterations** despite changes being accepted on other dimensions. That dimension may be judge-noise-bound; flag and stop.
4. **Cumulative cost exceeds $100** or **wall-clock exceeds 8 hours of compute**, whichever first.
5. **You discover a fixture-quality problem** (e.g., the source bundle for behavioral-health was actually missing key tier-1 sources). Stop, document, ask the founder whether to regenerate fixtures.

---

## 8. Final deliverables

When the loop stops, produce these artifacts:

1. **`docs/codex-iteration-log.md`** — chronological log of every iteration: hypothesis, files changed, scorecard delta, accept/revert decision.
2. **`docs/codex-section-drafting-results.md`** — summary report: baseline scorecard, final scorecard, biggest wins by dimension, biggest open weaknesses, recommended next experiments. Keep this under 800 words; it is for the founder, not for an internal audit.
3. **A PR description** ready to paste, listing every accepted change in plain English with the per-dimension lift.
4. **`tests/evals/section-drafting/`** — the harness, fixtures, baseline, and final run, committed and runnable by `npm run eval:sections` (add this script to `package.json`).

---

## 9. Anti-patterns — do not do these

- **Do not optimize the judge prompt to make scores go up.** The judge is the measuring instrument. If you change the instrument, prior measurements are meaningless. Re-calibration is the only legitimate reason to touch the judge, and only when the founder has confirmed a calibration drift.
- **Do not add few-shot examples drawn from the fixtures themselves.** That is in-distribution leakage. Few-shots must come from outside the eval set (other sectors, written by the founder, or from public consulting samples).
- **Do not chase Tier-3 sources out of the bibliography by deleting citations.** That gamifies the tier-mix metric without improving the primer. The right fix is to upweight Tier 1-2 retrieval or to demand the drafter prefer T1/T2 when both are available.
- **Do not make the prompts longer to hit completeness.** Prompt bloat correlates negatively with adherence at the margin. Prefer one well-stated rule over three vague ones.
- **Do not silently widen the schema** (`.optional()` everywhere, `z.any()`, etc.) to make outputs pass validation. Schema is part of the quality enforcement; loosening it loses ground.
- **Do not run the loop without committing each iteration separately.** If you batch changes, the founder cannot revert one accepted-but-bad iteration without losing good ones.

---

## 10. First three iterations are pre-suggested (use only if your own diagnosis agrees)

These are starting hypotheses based on a read of the current prompts. They are **not orders** — if your diagnosis after step 1 of the loop disagrees, follow your diagnosis.

**Iteration 1 candidate:** The system prompt says "Title MUST state a conclusion" but provides only one positive and one negative example, both for market sizing. Action-title compliance likely fails most on sections 5-11 (value chain, Porter's, competitive landscape, players, M&A, regulatory, tech) where there is no in-prompt exemplar of what a conclusion-style title looks like. Hypothesis: adding one positive + one negative action-title example per section type lifts action-title compliance by 10+ pp without other regressions.

**Iteration 2 candidate:** Voice failures (AI tells) typically cluster around section 6 (Porter's) and section 11 (tech/disruption) where the prompt does not constrain the analytical structure, leading to hedge-stacking. Hypothesis: forcing a fixed sub-structure for these two sections (e.g., for Porter's: per-force `rating: high|med|low`, `evidence: string[]`, `net_implication: string`) in the schema collapses hedging because the analyst is forced to commit.

**Iteration 3 candidate:** The drafter receives `priorSections.slice(0, 3)` as context, which only feeds sections 4-12 the first three sections. Narrative coherence across sections 7-12 likely fails because they cannot see section 3's market-sizing conclusion. Hypothesis: passing a rolling 200-character summary of *all* prior sections (not just 3) lifts narrative coherence with negligible token cost.

---

## 11. How to start

```
git checkout -b codex/section-drafting-loop-<YYYY-MM-DD>
# Read everything in §3.
# Build the harness per §4. This is one big commit, not part of the loop.
# Calibrate the judge per §4.4. Pause and report to founder.
# Begin §5 loop. Commit per iteration.
```

Report a status line at the end of every iteration: `iter N: hypothesis="..." | <dim> baseline→current | accepted/reverted | cost $X.XX`.

Good luck.
