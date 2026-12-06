import { useTranslation } from "react-i18next";
import { appDayOf } from "../../shared/app-day.js";
import { WaterBowlIcon } from "../components/icons.js";
import { Card } from "../components/ui/layout/Card.js";
import { formatNumber } from "../lib/format.js";
import { useSettings } from "../settings/settings.js";
import { CheckBowlButton } from "./CheckBowlButton.js";
import { daysAgo, useWater } from "./water.js";

/** Today's water for a pet with tracking on: bowl plus food, and the way into a bowl check. */
export function WaterCard({ petId }: { petId: number }) {
  const { t, i18n } = useTranslation();
  const { data: water } = useWater(petId);
  const { data: settings } = useSettings();

  if (!water || !settings) {
    return null;
  }
  const { card, lastFilledAt } = water;
  const filled = lastFilledAt !== null;

  const subtitle = filled
    ? [
        t("water.card.filled", {
          days: daysAgo(appDayOf(new Date(lastFilledAt), settings), water.today),
        }),
        ...(card.estimated ? [t("water.estimated")] : []),
      ].join(" · ")
    : t("water.card.notFilled");
  const food = t("water.card.food", { ml: card.foodMl });
  const bowlFigure =
    card.bowlMl === null
      ? null
      : t(card.bowlSpread ? "water.card.bowlSpread" : "water.card.bowl", { ml: card.bowlMl });
  const bowlPending = filled && bowlFigure === null;

  return (
    <Card className="gap-3 desktop:gap-3.5">
      <div className="flex items-center gap-3 desktop:gap-3.5">
        <span
          aria-hidden="true"
          className="flex size-10 flex-none items-center justify-center rounded-[10px] bg-wet text-wet-foreground desktop:size-11"
        >
          <WaterBowlIcon size={20} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold desktop:text-base">{t("water.card.title")}</h2>
          <span className="text-[13px] text-muted-foreground">{subtitle}</span>
        </div>
        <span className="flex flex-none items-baseline gap-1 tabular-nums">
          <span className="font-display text-figure font-semibold desktop:text-[34px]">
            {formatNumber(card.totalMl, i18n.language)}
          </span>
          <span className="text-sm text-muted-foreground desktop:text-[15px]">
            {t("common.ml")}
          </span>
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5 text-[13px] text-muted-foreground tabular-nums desktop:text-sm">
          {bowlPending && <span>{t("water.card.bowlPending")}</span>}
          <span>{filled && bowlFigure !== null ? `${bowlFigure} · ${food}` : food}</span>
          {card.uncountedFoods.length > 0 && (
            <span>
              {t("water.card.notCounted", {
                foods: new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(
                  card.uncountedFoods,
                ),
              })}
            </span>
          )}
        </span>
        <CheckBowlButton petId={petId} water={water} />
      </div>
    </Card>
  );
}
