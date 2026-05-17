import { z } from "zod";

const TopDownSchema = z.object({
  totalMarket: z.string(),
  methodology: z.string().min(20),
  sources: z.array(z.string()).min(1),
  adjustments: z.array(z.string()),
});

const BottomUpSchema = z.object({
  totalMarket: z.string(),
  methodology: z.string().min(20),
  sources: z.array(z.string()).min(1),
  factors: z.array(z.string()).min(2),
});

const ReconciliationSchema = z.object({
  gapPercent: z.number(),
  explanation: z.string().min(30),
  preferredEstimate: z.enum(["top_down", "bottom_up"]),
  confidence: z.enum(["low", "medium", "high"]),
});

export const MarketSizingSchema = z.object({
  topDown: TopDownSchema,
  bottomUp: BottomUpSchema,
  reconciliation: ReconciliationSchema,
});

export type MarketSizing = z.infer<typeof MarketSizingSchema>;
