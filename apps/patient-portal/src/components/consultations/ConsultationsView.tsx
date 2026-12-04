import { useState } from "react";
import { Stethoscope } from "lucide-react";
import { EmptyState, ERROR_BOX, LABEL } from "@healthoraa/ui";
import { usePatientConsultations } from "../../hooks/usePatientConsultations";
import { useDoctors } from "../../hooks/useDoctors";
import { useCustomerFeatureFlags } from "../../hooks/useCustomerFeatureFlags";
import { useNow } from "../../hooks/useNow";
import type { ConsultationItem, DoctorOption } from "../../types/consultations";
import { UpcomingCard } from "./UpcomingCard";
import { DoctorCard } from "./DoctorCard";
import { PastConsultations } from "./PastConsultations";
import { RxPreviewModal } from "./RxPreviewModal";
import { FollowupChatDrawer } from "../chat/FollowupChatDrawer";
import { BookingDrawer } from "./BookingDrawer";

const OPEN_STATES: ConsultationItem["state"][] = ["awaiting_payment", "confirmed", "held_on_device"];

function BookingDirectory() {
  const doctors = useDoctors();
  const [bookingWith, setBookingWith] = useState<DoctorOption | null>(null);

  if (doctors.isPending) return <p className="text-sm text-text-secondary">Loading doctors...</p>;
  if (doctors.isError) return <div role="alert" className={ERROR_BOX}>Doctor availability could not be loaded. {doctors.error.message}</div>;

  return (
    <>
      <section aria-labelledby="discovery-title" className="space-y-4">
        <div>
          <p className={LABEL}>Doctors</p>
          <h2 id="discovery-title" className="mt-1 text-base font-semibold text-text-primary">Book a visit</h2>
        </div>
        {(doctors.data ?? []).length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No doctors are accepting consultations right now"
            description="Verified doctors appear here when they open slots. Check again shortly."
            action={{ label: "Refresh doctors", onClick: () => void doctors.refetch() }}
          />
        ) : (
          <div className="space-y-3">
            {(doctors.data ?? []).map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} onBook={() => setBookingWith(doctor)} />
            ))}
          </div>
        )}
      </section>
      {bookingWith && <BookingDrawer key={bookingWith.id} doctor={bookingWith} onClose={() => setBookingWith(null)} />}
    </>
  );
}

export default function ConsultationsView() {
  const now = useNow(30_000);
  const consultations = usePatientConsultations();
  const availability = useCustomerFeatureFlags();
  const bookingEnabled = availability.data?.consultations_enabled === true;
  const [rxFor, setRxFor] = useState<ConsultationItem | null>(null);
  const [chatFor, setChatFor] = useState<ConsultationItem | null>(null);

  const items = consultations.data ?? [];
  const upcoming = items
    .filter((item) => OPEN_STATES.includes(item.state) && Date.parse(item.endsAt) > now.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const next = upcoming[0] ?? null;
  const history = items.filter((item) => item !== next);

  return (
    <div className="space-y-8">
      <section aria-label="Upcoming consultation">
        {consultations.isPending ? (
          <p className="py-10 text-center text-sm text-text-secondary">Loading your consultations...</p>
        ) : next ? (
          <UpcomingCard item={next} />
        ) : bookingEnabled ? (
          <EmptyState icon={Stethoscope} title="No upcoming consultation" description="Choose a doctor below and pick a time that suits you." />
        ) : null}
      </section>

      {availability.isError && (
        <div role="alert" className={ERROR_BOX}>Consultation availability could not be loaded. New bookings remain paused.</div>
      )}
      {!availability.isPending && !availability.isError && !bookingEnabled && (
        <section aria-labelledby="consultations-paused-title" className="rounded-featured border border-aura-line bg-aura-s1 p-6 md:p-8">
          <div className="flex items-start gap-4">
            <span className="rounded border border-accent-blue/20 bg-accent-blue/10 p-3 text-accent-blue"><Stethoscope className="h-5 w-5" aria-hidden="true" /></span>
            <div className="space-y-2">
              <h2 id="consultations-paused-title" className="font-display text-base font-medium text-text-primary">Consultation booking is temporarily paused</h2>
              <p className="max-w-2xl text-sm leading-relaxed text-text-secondary">We&apos;re preparing this service for a later release. Existing appointments, prescriptions and follow-up history remain available below.</p>
            </div>
          </div>
        </section>
      )}

      {bookingEnabled && <BookingDirectory />}

      <section aria-labelledby="history-title" className="space-y-4">
        <div>
          <p className={LABEL}>History</p>
          <h2 id="history-title" className="mt-1 text-base font-semibold text-text-primary">Past consultations and prescriptions</h2>
        </div>
        {consultations.isError && <div className={ERROR_BOX}>Could not load your history. {consultations.error.message}</div>}
        {!consultations.isPending && <PastConsultations items={history} onOpenRx={setRxFor} onOpenChat={setChatFor} />}
      </section>

      {rxFor?.prescription && <RxPreviewModal prescription={rxFor.prescription} onClose={() => setRxFor(null)} />}
      {chatFor && <FollowupChatDrawer key={chatFor.id} item={chatFor} onClose={() => setChatFor(null)} />}
    </div>
  );
}
