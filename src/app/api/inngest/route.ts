import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { generatePrimer } from "@/lib/inngest/functions/generate-primer";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [generatePrimer],
});
