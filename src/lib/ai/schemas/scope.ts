import { z } from "zod";

export const ScopeOutputSchema = z.object({
  industry: z.string().min(3),
  geography: z.string().min(2),
  naicsCodes: z.array(z.string()).min(1),
  subSegments: z.array(z.string()).min(1),
  inScope: z.array(z.string()).min(1),
  outOfScope: z.array(z.string()),
  estimatedMarketSize: z.string(),
  keySearchTerms: z.array(z.string()).min(3),
});

export type ScopeOutput = z.infer<typeof ScopeOutputSchema>;
