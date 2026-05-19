import { inngest } from "@/lib/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { runScopeAndPlan } from "./steps/scope-and-plan";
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

// Keep retries configurable: low API tiers can fail fast, higher tiers can redraft.
const MAX_QUALITY_RETRIES = Number(process.env.PRIMER_MAX_QUALITY_RETRIES ?? "1");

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

      // Stages 1+2 combined: Scope Clarification + Research Planning (single Claude call)
      const scopeAndPlan = await step.run("scope-and-plan", async () => {
        await updateProgress(primerId, 1);
        const result = await runScopeAndPlan({
          industry: primer.industry,
          geography: primer.geography,
          scopeNotes: primer.scope_notes ?? undefined,
        });
        await updateProgress(primerId, 2);
        return result;
      });
      // Extract research plan portion for source gathering
      const researchPlan = { sections: scopeAndPlan.sections };

      // Stage 3: Source Gathering
      const sources = await step.run("source-gathering", async () => {
        await updateProgress(primerId, 3);
        const result = await runSourceGathering(primerId, researchPlan);
        await updateProgress(primerId, 3);
        return result;
      });

      // Stage 4: Market Sizing. This feeds Section 3 so the primer uses the triangulation.
      const marketSizing = await step.run("market-sizing", async () => {
        await updateProgress(primerId, 4);
        const result = await runMarketSizing(
          primer.industry,
          primer.geography,
          sources
        );
        await updateProgress(primerId, 4);
        return result;
      });

      // Stage 5: Section Drafting
      const sectionsResult = await step.run("section-drafting", async () => {
        await updateProgress(primerId, 5);
        const result = await runSectionDrafting(
          primerId,
          primer.industry,
          primer.geography,
          sources,
          marketSizing
        );
        await updateProgress(primerId, 5);
        return result;
      });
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
            failedNumbers,
            marketSizing
          );
          result = await runAssemblyAndQualityCheck(sections, sources);
        }

        if (result.needsRegen) {
          const failed = result.failedSectionNumbers.join(", ") || "unknown";
          throw new Error(
            `Quality gate failed after ${retries} redraft attempt(s). Failed sections: ${failed}`
          );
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
