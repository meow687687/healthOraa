import type { DeviceBooking } from "../types/consultations";

// Unsent booking summaries live only for the current page session and are scoped
// by patient. Clinical intake is never written to browser storage.
const bookingsByPatient = new Map<string, DeviceBooking[]>();
const LEGACY_STORAGE_KEY = "healthoraa.patient.bookings.v1";
let legacyBookingNoticePending = false;

const removeLegacyBookings = (): void => {
  try {
    if (typeof window !== "undefined") {
      legacyBookingNoticePending =
        window.localStorage.getItem(LEGACY_STORAGE_KEY) !== null;
      if (legacyBookingNoticePending) {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
  } catch {
    // The legacy data is ignored even when browser storage is unavailable.
  }
};

removeLegacyBookings();

export const hasLegacyBookingNotice = (): boolean =>
  legacyBookingNoticePending;

export const dismissLegacyBookingNotice = (): void => {
  legacyBookingNoticePending = false;
};

export const readDeviceBookings = (patientId: string): DeviceBooking[] =>
  bookingsByPatient.get(patientId) ?? [];

export const appendDeviceBooking = (
  patientId: string,
  booking: DeviceBooking,
): void => {
  bookingsByPatient.set(patientId, [
    ...readDeviceBookings(patientId),
    booking,
  ]);
};

export const deviceBookedSlotIds = (patientId: string): Set<string> =>
  new Set(readDeviceBookings(patientId).map((booking) => booking.slotId));

export const clearDeviceBookings = (): void => {
  bookingsByPatient.clear();
};
