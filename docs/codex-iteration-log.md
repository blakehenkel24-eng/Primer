# Section Drafting Autoresearch Iteration Log

| Iteration | Hypothesis | Files changed | Scorecard delta | Decision |
|---|---|---|---|---|
| Harness | Build deterministic section-drafting eval before prompt changes. | `tests/evals/section-drafting/*`, `package.json`, `.omx/specs/autoresearch-section-drafting/*` | Baseline captured after fixtures generated. | setup |
| 1 | Action-title failures cluster outside market sizing because prompt gives only generic title guidance. Add one wrong/right title example per section type and tighten title matching. | `src/lib/ai/prompts/section-drafting.ts`, `src/lib/ai/schemas/section.ts`, `tests/evals/section-drafting/*` | action-title compliance 0.0% -> 83.3%; citation density 32.9% -> 98.6%; completeness 25.0% -> 100.0%; no dimension regressed >5 pp; cost $0.00 | accepted |
