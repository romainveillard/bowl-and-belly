import { useState } from "react";
import { useTranslation } from "react-i18next";
import { button } from "../components/ui/forms/button.js";
import { useSettings } from "../settings/settings.js";
import { CheckBowlSheet } from "./CheckBowlSheet.js";
import type { WaterSummary } from "./water.js";

/** "Check bowl", or "Fill bowl" before the first fill, opening the bowl check. */
export function CheckBowlButton({
  petId,
  water,
  className = "",
}: {
  petId: number;
  water: WaterSummary;
  className?: string;
}) {
  const { t } = useTranslation();
  const { data: settings } = useSettings();
  const [checking, setChecking] = useState(false);

  if (!settings) {
    return null;
  }
  return (
    <>
      <button
        type="button"
        className={`${button.outline} h-10 flex-none px-4 text-sm whitespace-nowrap ${className}`}
        onClick={() => setChecking(true)}
      >
        {t(water.lastCheck ? "water.card.check" : "water.card.fill")}
      </button>
      {checking && (
        <CheckBowlSheet
          petId={petId}
          lastCheck={water.lastCheck}
          lastRefilledToMl={water.lastRefilledToMl}
          evaporationMlPerDay={water.evaporationMlPerDay}
          settings={settings}
          onClose={() => setChecking(false)}
        />
      )}
    </>
  );
}
