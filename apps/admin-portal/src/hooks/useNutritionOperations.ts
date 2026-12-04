import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import {
  nutritionistAssignmentSchema,
  portalOperationsSettingsSchema,
} from "@healthoraa/validation";
import type {
  NutritionistAssignmentInput,
  PortalOperationsSettingsInput,
} from "@healthoraa/validation";
import type { Database, PractitionerDetail } from "@healthoraa/types";
import { supabase } from "../lib/supabase";

type Settings = Database["public"]["Tables"]["portal_operations_settings"]["Row"];
type AssignmentStatus = Database["public"]["Enums"]["program_assignment_status"];

export interface NutritionEnrolment {
  id: string;
  started_at: string;
  expires_at: string;
  assignment_status: AssignmentStatus;
  dietitian_id: string | null;
  patient: { full_name: string } | null;
  program: { title: string } | null;
  dietitian: { full_name: string } | null;
}

export interface NutritionistOption {
  id: string;
  practitioner_type: PractitionerDetail["practitioner_type"];
  is_active: boolean;
  verification_status: PractitionerDetail["verification_status"];
  profiles: { full_name: string } | null;
}

export interface NutritionOperationsData {
  settings: Settings;
  enrolments: NutritionEnrolment[];
  nutritionists: NutritionistOption[];
  assignedThisMonth: number;
}

export const nutritionOperationsKey = ["nutrition-operations"] as const;

const currentIndiaMonthStart = (): string => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return new Date(Date.UTC(year, month - 1, 1) - 330 * 60 * 1000).toISOString();
};

export const useNutritionOperations = (): UseQueryResult<NutritionOperationsData, Error> =>
  useQuery<NutritionOperationsData, Error>({
    queryKey: nutritionOperationsKey,
    queryFn: async (): Promise<NutritionOperationsData> => {
      const monthStart = currentIndiaMonthStart();
      const [settingsResult, enrolmentsResult, nutritionistsResult, assignmentsResult] = await Promise.all([
        supabase.from("portal_operations_settings").select("*").eq("id", true).single(),
        supabase
          .from("program_enrolments")
          .select(
            "id, started_at, expires_at, assignment_status, dietitian_id, patient:profiles!program_enrolments_patient_id_fkey(full_name), program:programs!program_enrolments_program_id_fkey(title), dietitian:profiles!program_enrolments_dietitian_id_fkey(full_name)",
          )
          .eq("status", "active")
          .gt("expires_at", new Date().toISOString())
          .in("assignment_status", ["pending", "assigned"])
          .order("created_at", { ascending: false }),
        supabase
          .from("practitioner_details")
          .select("id, practitioner_type, is_active, verification_status, profiles!practitioner_details_id_fkey(full_name)")
          .eq("practitioner_type", "nutritionist")
          .eq("is_active", true)
          .eq("verification_status", "verified")
          .order("created_at", { ascending: true }),
        supabase
          .from("program_enrolments")
          .select("id")
          .eq("assignment_status", "assigned")
          .gte("assigned_at", monthStart),
      ]);

      const error = settingsResult.error ?? enrolmentsResult.error ?? nutritionistsResult.error ?? assignmentsResult.error;
      if (error) throw new Error(error.message);
      if (!settingsResult.data) throw new Error("Portal operations settings are missing.");
      return {
        settings: settingsResult.data,
        enrolments: (enrolmentsResult.data ?? []).map((row) => ({
          id: row.id,
          started_at: row.started_at,
          expires_at: row.expires_at,
          assignment_status: row.assignment_status,
          dietitian_id: row.dietitian_id,
          patient: row.patient,
          program: row.program,
          dietitian: row.dietitian,
        })),
        nutritionists: (nutritionistsResult.data ?? []).map((row) => ({
          id: row.id,
          practitioner_type: row.practitioner_type,
          is_active: row.is_active,
          verification_status: row.verification_status,
          profiles: row.profiles,
        })),
        assignedThisMonth: assignmentsResult.data?.length ?? 0,
      };
    },
  });

export const useSaveNutritionOperationsSettings = (): UseMutationResult<Settings, Error, PortalOperationsSettingsInput> => {
  const queryClient = useQueryClient();
  return useMutation<Settings, Error, PortalOperationsSettingsInput>({
    mutationFn: async (input): Promise<Settings> => {
      const parsed = portalOperationsSettingsSchema.safeParse(input);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the operations settings.");
      const { data, error } = await supabase.rpc("update_portal_operations_settings", {
        p_monthly_nutrition_capacity: parsed.data.monthly_nutrition_capacity,
        p_consultations_enabled: parsed.data.consultations_enabled,
        p_shop_enabled: parsed.data.shop_enabled,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionOperationsKey }),
  });
};

export const useAssignNutritionist = (): UseMutationResult<
  Database["public"]["Tables"]["program_enrolments"]["Row"],
  Error,
  NutritionistAssignmentInput
> => {
  const queryClient = useQueryClient();
  return useMutation<Database["public"]["Tables"]["program_enrolments"]["Row"], Error, NutritionistAssignmentInput>({
    mutationFn: async (input) => {
      const parsed = nutritionistAssignmentSchema.safeParse(input);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Choose a valid nutritionist.");
      const { data, error } = await supabase.rpc("admin_assign_program_nutritionist", {
        p_enrolment_id: parsed.data.enrolmentId,
        p_nutritionist_id: parsed.data.nutritionistId,
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionOperationsKey }),
  });
};
