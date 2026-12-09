import { z } from "zod";

export const creationReferenceSchema = z.object({
  id: z.string(),
  angleIndex: z.number().int().min(0).max(2),
  title: z.string(),
  url: z.string(),
  source: z.string(),
  description: z.string(),
  takeaway: z.string(),
  imageUrl: z.string(),
  imageSourceUrl: z.string().optional(),
  mediaCapturedAt: z.string().optional(),
  mediaExpiresAt: z.string().optional(),
});

export type CreationReference = z.infer<typeof creationReferenceSchema>;

export type SearchReference = Omit<CreationReference, "takeaway">;

export const referenceTakeawaysSchema = z.object({
  takeaways: z.array(z.object({
    index: z.number().int().min(0),
    takeaway: z.string().trim().min(1).max(200),
  })),
});
