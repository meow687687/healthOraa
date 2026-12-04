import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { programMessageSchema } from "@healthoraa/validation";
import type { Database } from "@healthoraa/types";
import { supabase } from "../lib/supabase";
import { useDoctor } from "../context/DoctorContext";

type AssignmentStatus = Database["public"]["Enums"]["program_assignment_status"];

export interface NutritionProgram {
  id: string;
  started_at: string;
  expires_at: string;
  assignment_status: AssignmentStatus;
  patient: { full_name: string; phone: string | null } | null;
  program: { title: string; category: Database["public"]["Enums"]["program_category"] } | null;
}

export interface NutritionMessage {
  id: string;
  sender_id: string;
  content: string | null;
  created_at: string;
}

export const nutritionProgramsKey = (practitionerId: string) => ["nutrition", "clients", practitionerId] as const;
export const nutritionMessagesKey = (enrolmentId: string) => ["nutrition", "messages", enrolmentId] as const;

export const useAssignedNutritionPrograms = (): UseQueryResult<NutritionProgram[], Error> => {
  const { doctor } = useDoctor();
  return useQuery<NutritionProgram[], Error>({
    queryKey: nutritionProgramsKey(doctor.id),
    queryFn: async (): Promise<NutritionProgram[]> => {
      const { data, error } = await supabase
        .from("program_enrolments")
        .select("id, started_at, expires_at, assignment_status, patient:profiles!program_enrolments_patient_id_fkey(full_name, phone), program:programs!program_enrolments_program_id_fkey(title, category)")
        .eq("dietitian_id", doctor.id)
        .eq("status", "active")
        .eq("assignment_status", "assigned")
        .gt("expires_at", new Date().toISOString())
        .order("started_at", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []).map((row) => ({
        id: row.id,
        started_at: row.started_at,
        expires_at: row.expires_at,
        assignment_status: row.assignment_status,
        patient: row.patient,
        program: row.program,
      }));
    },
  });
};

export const useNutritionProgramMessages = (enrolmentId: string): UseQueryResult<NutritionMessage[], Error> =>
  useQuery<NutritionMessage[], Error>({
    queryKey: nutritionMessagesKey(enrolmentId),
    enabled: Boolean(enrolmentId),
    queryFn: async (): Promise<NutritionMessage[]> => {
      const { data, error } = await supabase
        .from("program_messages")
        .select("id, sender_id, content, created_at")
        .eq("enrolment_id", enrolmentId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

export const useSendNutritionProgramMessage = (program: NutritionProgram): UseMutationResult<NutritionMessage, Error, string> => {
  const { doctor } = useDoctor();
  const queryClient = useQueryClient();
  return useMutation<NutritionMessage, Error, string>({
    mutationFn: async (content): Promise<NutritionMessage> => {
      const parsed = programMessageSchema.safeParse({ content });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Write a message before sending.");
      if (new Date() >= new Date(program.expires_at)) throw new Error("This program's messaging period has ended.");
      const { data, error } = await supabase
        .from("program_messages")
        .insert({ enrolment_id: program.id, sender_id: doctor.id, content: parsed.data.content })
        .select("id, sender_id, content, created_at")
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: nutritionMessagesKey(program.id) }),
  });
};
