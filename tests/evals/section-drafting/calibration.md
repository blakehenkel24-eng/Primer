# Section Drafting Judge Calibration

Status: not founder-calibrated.

This deterministic harness was used to execute the first artifact-gated autoresearch loop without spending API budget. Live runs now use three-vote LLM judging by default, but the scorecard remains directional until the founder spot-grades 5-10 baseline or live sections against the same scorecard.

Current calibration note:
- Deterministic judge is useful for regression gates and workflow proof.
- It is not a substitute for founder calibration on real generated sections.
- Add founder grades to `tests/evals/section-drafting/founder-calibration.json` using `founder-calibration.template.json` as the shape.
- If founder pass/fail disagreement exceeds 20%, tune the judge before changing section drafting prompts again.
