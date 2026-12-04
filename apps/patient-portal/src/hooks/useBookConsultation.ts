import { useMutation, useQueryClient } from "@tanstack/react-query";
import { patientIntakeSchema } from "@healthoraa/validation";
import type { PatientIntakeInput } from "@healthoraa/validation";
import { supabase } from "../lib/supabase";
import { usePatient } from "../context/patientState";
import { appendDeviceBooking } from "../lib/deviceBookingStore";
import { gstOn, rupeesToPaise } from "../lib/money";
import type { BookingReceipt, BookingRequest, DeviceBooking } from "../types/consultations";

const newReference = (): string => `HLX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

type ServerOutcome =
  | {
      ok: true;
      reference: string;
      notice: string | null;
      feePaise: number;
      gstPaise: number;
      totalPaise: number;
    }
  | { ok: false; reason: string };

// The server reads the practitioner's fee and returns the authoritative fee, GST, and total.
const bookOnServer = async (patientId: string, slotId: string, intake: PatientIntakeInput): Promise<ServerOutcome> => {
  const { data, error } = await supabase.rpc("initiate_consultation_booking", {
    p_slot_id: slotId,
    p_patient_id: patientId,
    p_chief_complaint: intake.chief_complaint,
  });
  if (error) return { ok: false, reason: error.message };

  const row = data?.[0];
  if (!row) return { ok: false, reason: "The booking service returned no consultation." };

  const { error: intakeError } = await supabase.from("patient_intake_forms").insert({
    patient_id: patientId,
    consultation_id: row.consultation_row.id,
    age: intake.age,
    gender: intake.gender,
    chief_complaint: intake.chief_complaint,
    symptoms_duration: intake.symptoms_duration,
    known_allergies: intake.known_allergies ?? [],
    current_medications: intake.current_medications ?? [],
  });

  return {
    ok: true,
    reference: row.order_id,
    notice: intakeError
      ? "Your appointment request reached the clinic, but your health intake did not. Please wait for the clinic to confirm next steps before paying."
      : null,
    feePaise: row.fee_paise,
    gstPaise: row.gst_paise,
    totalPaise: row.total_paise,
  };
};

const noticeFor = (reason: string | null): string =>
  reason === null
    ? "This demo slot is only a local preview. No appointment was sent to the clinic."
    : "The clinic did not receive this request, so the appointment is not confirmed. Please try again when service is available.";

// Saves a booking request. Live slots go to the server; demo slots and refused bookings are held on this device.
export const useBookConsultation = () => {
  const patient = usePatient();
  const queryClient = useQueryClient();

  return useMutation<BookingReceipt, Error, BookingRequest>({
    mutationFn: async ({ doctor, slot, intake: rawIntake }) => {
      const parsed = patientIntakeSchema.safeParse(rawIntake);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the intake form.");
      const intake = parsed.data;

      const feePaise = rupeesToPaise(doctor.feeInr);
      const gstPaise = gstOn(feePaise);
      const totalPaise = feePaise + gstPaise;
      const common = {
        doctorName: doctor.displayName,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        feePaise,
        gstPaise,
        totalPaise,
      };

      let reason: string | null = null;
      if (slot.source === "live") {
        const outcome = await bookOnServer(patient.id, slot.id, intake);
        if (outcome.ok) {
          return {
            ...common,
            feePaise: outcome.feePaise,
            gstPaise: outcome.gstPaise,
            totalPaise: outcome.totalPaise,
            reference: outcome.reference,
            state: "awaiting_payment",
            notice: outcome.notice,
          };
        }
        reason = outcome.reason;
      }

      const reference = newReference();
      const booking: DeviceBooking = {
        reference,
        slotId: slot.id,
        doctorId: doctor.id,
        doctorName: doctor.displayName,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        totalPaise,
        createdAt: new Date().toISOString(),
      };
      appendDeviceBooking(patient.id, booking);
      return { ...common, reference, state: "held_on_device", notice: noticeFor(reason) };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["consultations"] }),
  });
};
