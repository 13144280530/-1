import { z } from "zod";

export const creationAngleSchema = z.object({
  title: z.string().trim().min(1).max(80),
  opening: z.string().trim().min(1).max(500),
  structure: z.array(z.string().trim().min(1).max(300)).min(1).max(8),
  draft: z.string().trim().min(1).max(4000),
  materials: z.array(z.string().trim().min(1).max(300)).min(1).max(8),
  platformAdvice: z.string().trim().min(1).max(1000),
  searchKeywords: z.array(z.string().trim().min(1).max(30)).min(1).max(6),
});

export const creationPlanSchema = z.object({
  angles: z.array(creationAngleSchema).length(3),
});

export type CreationAngle = z.infer<typeof creationAngleSchema>;
