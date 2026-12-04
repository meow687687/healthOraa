import { useState } from "react";
import { Apple, Check, Settings2, Users } from "lucide-react";
import { BTN_PRIMARY, ERROR_BOX, INPUT, LABEL, PANEL } from "../ui/tokens";
import { Badge } from "../ui/Badge";
import { ViewHeader } from "../ui/ViewHeader";
import {
  useAssignNutritionist,
  useNutritionOperations,
  useSaveNutritionOperationsSettings,
} from "../../hooks/useNutritionOperations";
import type { NutritionEnrolment, NutritionOperationsData } from "../../hooks/useNutritionOperations";

type SettingsForm = Pick<NutritionOperationsData["settings"],
  "monthly_nutrition_capacity" | "consultations_enabled" | "shop_enabled">;

function AssignmentCard({ enrolment, data }: { enrolment: NutritionEnrolment; data: NutritionOperationsData }) {
  const assign = useAssignNutritionist();
  const [nutritionistId, setNutritionistId] = useState(enrolment.dietitian_id ?? "");
  const currentName = enrolment.dietitian?.full_name;
  const saving = assign.isPending && assign.variables?.enrolmentId === enrolment.id;

  return (
    <article className="grid gap-4 border-t border-aura-line px-5 py-4 md:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)] md:items-center">
      <div className="min-w-0">
        <p className="truncate font-semibold text-text-primary">{enrolment.patient?.full_name ?? "Patient"}</p>
        <p className="mt-1 truncate text-sm text-text-secondary">{enrolment.program?.title ?? "Nutrition program"}</p>
        <p className="mt-1 text-xs text-text-muted">
          {enrolment.assignment_status === "pending" ? "Awaiting assignment" : `Assigned to ${currentName ?? "nutritionist"}`}
          {" · "}Started {new Date(enrolment.started_at).toLocaleDateString()}
        </p>
      </div>
      <div className="flex min-w-0 gap-2">
        <label className="sr-only" htmlFor={`nutritionist-${enrolment.id}`}>Nutritionist for {enrolment.patient?.full_name ?? "patient"}</label>
        <select
          id={`nutritionist-${enrolment.id}`}
          className={`${INPUT} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2`}
          value={nutritionistId}
          disabled={data.nutritionists.length === 0 || saving}
          onChange={(event) => setNutritionistId(event.target.value)}
        >
          <option value="">Choose nutritionist</option>
          {data.nutritionists.map((nutritionist) => (
            <option key={nutritionist.id} value={nutritionist.id}>{nutritionist.profiles?.full_name ?? "Nutritionist"}</option>
          ))}
        </select>
        <button
          type="button"
          className={`${BTN_PRIMARY} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2`}
          disabled={!nutritionistId || saving || data.nutritionists.length === 0}
          onClick={() => assign.mutate({ enrolmentId: enrolment.id, nutritionistId })}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          {saving ? "Saving" : enrolment.assignment_status === "assigned" ? "Reassign" : "Assign"}
        </button>
      </div>
      {assign.isError && assign.variables?.enrolmentId === enrolment.id && (
        <p className="text-xs text-accent-red md:col-span-2">Could not assign nutritionist: {assign.error.message}</p>
      )}
    </article>
  );
}

export default function NutritionAssignmentsView() {
  const operations = useNutritionOperations();
  const save = useSaveNutritionOperationsSettings();
  const [settingsDraft, setSettingsDraft] = useState<SettingsForm | null>(null);

  if (operations.isPending) return <p className="py-16 text-center text-sm text-text-secondary">Loading nutrition operations…</p>;
  if (operations.isError || !operations.data) return <div className={ERROR_BOX}>Could not load nutrition operations: {operations.error?.message}</div>;

  const data = operations.data;
  const savedSettings: SettingsForm = {
    monthly_nutrition_capacity: data.settings.monthly_nutrition_capacity,
    consultations_enabled: data.settings.consultations_enabled,
    shop_enabled: data.settings.shop_enabled,
  };
  const settings = settingsDraft ?? savedSettings;
  const updateSettings = <Key extends keyof SettingsForm,>(key: Key, value: SettingsForm[Key]): void => {
    setSettingsDraft((current) => ({ ...(current ?? savedSettings), [key]: value }));
  };
  const percent = data.settings.monthly_nutrition_capacity === 0
    ? 0
    : Math.min(100, Math.round(data.assignedThisMonth / data.settings.monthly_nutrition_capacity * 100));

  return (
    <div className="space-y-6">
      <ViewHeader
        icon={Apple}
        title="Nutrition operations"
        subtitle="Capacity, practitioner assignment and customer feature availability"
        action={<Badge tone="blue"><Users className="h-3.5 w-3.5" />{data.enrolments.length} active clients</Badge>}
      />

      <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div className={`${PANEL} space-y-4`}>
          <div className="flex items-center gap-2"><Settings2 className="h-4 w-4 text-accent-blue" /><h2 className="font-semibold">Monthly nutrition capacity</h2></div>
          <p className="text-sm text-text-secondary">Paid program enrollments are assigned automatically while capacity remains. Overflow stays in the queue for manual assignment.</p>
          <div className="flex items-end gap-3">
            <label className="min-w-0 flex-1 space-y-2">
              <span className={LABEL}>Clients per month</span>
            <input type="number" min={0} max={10000} className={`${INPUT} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2`} value={settings.monthly_nutrition_capacity}
                onChange={(event) => updateSettings("monthly_nutrition_capacity", event.target.valueAsNumber)} />
            </label>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-text-secondary"><span>Assigned this month</span><span>{data.assignedThisMonth} / {data.settings.monthly_nutrition_capacity}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-aura-s3">
              <div
                className="h-full w-full origin-left rounded-full bg-accent-blue transition-transform duration-300 motion-reduce:transition-none"
                style={{ transform: `scaleX(${percent / 100})` }}
              />
            </div>
          </div>
          <div className="space-y-3 border-t border-aura-line pt-4">
            <label className="flex items-center justify-between gap-4 text-sm text-text-primary">
              <span>Enable customer consultations</span>
              <input type="checkbox" checked={settings.consultations_enabled} onChange={(event) => updateSettings("consultations_enabled", event.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm text-text-primary">
              <span>Enable customer shop</span>
              <input type="checkbox" checked={settings.shop_enabled} onChange={(event) => updateSettings("shop_enabled", event.target.checked)} />
            </label>
            <p className="text-xs text-text-muted">Save applies these switches to both portal and app data access. Existing records remain available.</p>
          </div>
          <div className="flex justify-end">
            <button type="button" className={`${BTN_PRIMARY} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2`} disabled={save.isPending} onClick={() => save.mutate(settings, { onSuccess: () => setSettingsDraft(null) })}>
              {save.isPending ? "Saving" : "Save settings"}
            </button>
          </div>
          {save.isError && <p className="text-xs text-accent-red">Could not save settings: {save.error.message}</p>}
        </div>

        <div className={`${PANEL} overflow-hidden p-0`}>
          <div className="flex items-center justify-between gap-3 p-5">
            <div><h2 className="font-semibold">Program assignment queue</h2><p className="mt-1 text-xs text-text-muted">Assign or reassign an active client to a verified nutritionist.</p></div>
            <Badge tone={data.enrolments.some((row) => row.assignment_status === "pending") ? "amber" : "emerald"}>
              {data.enrolments.filter((row) => row.assignment_status === "pending").length} pending
            </Badge>
          </div>
          {data.enrolments.length === 0 ? (
            <p className="border-t border-aura-line px-5 py-8 text-center text-sm text-text-muted">No active program enrollments need assignment.</p>
          ) : data.enrolments.map((enrolment) => <AssignmentCard key={enrolment.id} enrolment={enrolment} data={data} />)}
          {data.nutritionists.length === 0 && <p className="border-t border-aura-line px-5 py-3 text-xs text-accent-amber">No active, verified nutritionists are available. Set practitioner type and verify their profile first.</p>}
        </div>
      </section>
    </div>
  );
}
