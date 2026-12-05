import { useState } from "react";
import { useTranslation } from "react-i18next";
import { button } from "../components/ui/forms/button.js";
import { useSettings } from "../settings/settings.js";
import { CheckBowlSheet } from "./CheckBowlSheet.js";
import { useWaterChecks } from "./water.js";

/** "Check bowl", or "Fill bowl" before the first fill, opening the bowl check. */
export function CheckBowlButton({
  petId,
  evaporationMlPerDay,
  className = "",
}: {
  petId: number;
  evaporationMlPerDay: number;
  className?: string;
}) {
  const { t } = useTranslation();
  const { data: checks } = useWaterChecks(petId);
  const { data: settings } = useSettings();
  const [checking, setChecking] = useState(false);

  if (!checks || !settings) {
    return null;
  }
  return (
    <>
      <button
        type="button"
        className={`${button.outline} h-10 flex-none px-4 text-sm whitespace-nowrap ${className}`}
        onClick={() => setChecking(true)}
      >
        {t(checks.length > 0 ? "water.card.check" : "water.card.fill")}
      </button>
      {checking && (
        <CheckBowlSheet
          petId={petId}
          checks={checks}
          evaporationMlPerDay={evaporationMlPerDay}
          settings={settings}
          onClose={() => setChecking(false)}
        />
      )}
    </>
  );
}
