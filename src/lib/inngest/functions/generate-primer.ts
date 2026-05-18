import { inngest } from "@/lib/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { runScopeClarification } from "./steps/scope-clarification";
import { runResearchPlanning } from "./steps/research-planning";
import { runSourceGathering } from "./steps/source-gathering";
import { runSectionDrafting, redraftSections } from "./steps/section-drafting";
import { runMarketSizing } from "./steps/market-sizing";
import { runAssemblyAndQualityCheck } from "./steps/assembly-quality";
import { runRender } from "./steps/render";
import {
  updateProgress,
  markGenerationComplete,
  markGenerationFailed,
} from "./helpers/progress";

// Set to 0 to skip re-draft loop — 8k output tokens/min org limit makes retries impractical
// Increase when on a higher Anthropic billing tier (Build tier = 80k/min)
const MAX_QUALITY_RETRIES = 0;

export const generatePrimer = inngest.createFunction(
  {
    id: "generate-primer",
    retries: 1,
    triggers: [{ event: "primer/generate.requested" }],
  },
  async ({ event, step }) => {
    const { primerId, userId } = event.data as {
      primerId: string;
      userId: string;
    };
    const supabase = createAdminClient();

    try {
      const primerQuery = await supabase
        .from("primers")
        .select("*")
        .eq("id", primerId)
        .single();

      if (!primerQuery.data) {
        throw new Error(`Primer ${primerId} not found`);
      }

      // Capture data before TypeScript narrowing loses the type
      const primer: typeof primerQuery.data = primerQuery.data;

      // Stage 1: Scope Clarification
      const scope = await step.run("scope-clarification", async () => {
        await updateProgress(primerId, 1);
        const result = await runScopeClarification({
          industry: primer.industry,
          geography: primer.geography,
          scopeNotes: primer.scope_notes ?? undefined,
        });
        await updateProgress(primerId, 1);
        return result;
      });

      // Stage 2: Research Planning
      const researchPlan = await step.run("research-planning", async () => {
        await updateProgress(primerId, 2);
        const result = await runResearchPlanning(scope);
        await updateProgress(primerId, 2);
        return result;
      });

      // Stage 3: Source Gathering
      const sources = await step.run("source-gathering", async () => {
        await updateProgress(primerId, 3);
        const result = await runSourceGathering(primerId, researchPlan);
        await updateProgress(primerId, 3);
        return result;
      });

      // Stages 4 & 5: Section Drafting + Market Sizing (parallel — both only need sources)
      const [sectionsResult] = await Promise.all([
        step.run("section-drafting", async () => {
          await updateProgress(primerId, 4);
          const result = await runSectionDrafting(
            primerId,
            primer.industry,
            primer.geography,
            sources
          );
          await updateProgress(primerId, 4);
          return result;
        }),
        step.run("market-sizing", async () => {
          await updateProgress(primerId, 5);
          const result = await runMarketSizing(
            primer.industry,
            primer.geography,
            sources
          );
          await updateProgress(primerId, 5);
          return result;
        }),
      ]);
      let sections = sectionsResult;

      // Stage 6: Assembly & Quality Check (with targeted reflection loop)
      await step.run("assembly-quality", async () => {
        await updateProgress(primerId, 6);

        let result = await runAssemblyAndQualityCheck(sections, sources);
        let retries = 0;

        while (result.needsRegen && retries < MAX_QUALITY_RETRIES) {
          retries++;
          // Only re-draft failed sections, not all 12
          const failedNumbers = result.failedSectionNumbers;
          if (failedNumbers.length === 0) break;

          sections = await redraftSections(
            primerId,
            primer.industry,
            primer.geography,
            sources,
            sections,
            failedNumbers
          );
          result = await runAssemblyAndQualityCheck(sections, sources);
        }

        await updateProgress(primerId, 6);
        return result;
      });

      // Stage 7: Render (HTML + PDF)
      const renderResult = await step.run("render", async () => {
        await updateProgress(primerId, 7);

        const primerTitle = `${primer.industry} Industry Primer — ${primer.geography}`;
        const result = await runRender(primerId, primerTitle, sections);

        await supabase
          .from("primers")
          .update({
            title: primerTitle,
            html_url: result.htmlUrl,
            pdf_url: result.pdfUrl,
          })
          .eq("id", primerId);

        await updateProgress(primerId, 7);
        return result;
      });

      await markGenerationComplete(primerId, {
        claude: 0.70,
        tavily: 0.20,
        perplexity: 0.25,
        browserless: 0.30,
      });

      void userId; // Available for future per-user analytics
      return { success: true, ...renderResult };
    } catch (error) {
      await markGenerationFailed(
        primerId,
        error instanceof Error ? error.message : String(error)
      );
      throw error;
    }
  }
);
