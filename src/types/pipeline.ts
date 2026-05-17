export type StageStatus = "pending" | "running" | "complete" | "failed" | "retrying";

export interface StageProgress {
  stage: number;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface GenerationProgress {
  currentStage: number;
  stages: Record<number, StageProgress>;
  sectionsCompleted?: number;
  totalSections?: number;
}

export type PipelineEvent = {
  name: "primer/generate.requested";
  data: {
    primerId: string;
    userId: string;
  };
};
