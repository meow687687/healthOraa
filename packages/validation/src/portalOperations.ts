import { z } from "zod";

export const portalOperationsSettingsSchema = z.object({
  monthly_nutrition_capacity: z.number().int().min(0).max(10_000),
  consultations_enabled: z.boolean(),
  shop_enabled: z.boolean(),
});

export type PortalOperationsSettingsInput = z.infer<typeof portalOperationsSettingsSchema>;

export const nutritionistAssignmentSchema = z.object({
  enrolmentId: z.string().uuid(),
  nutritionistId: z.string().uuid(),
});

export type NutritionistAssignmentInput = z.infer<typeof nutritionistAssignmentSchema>;
