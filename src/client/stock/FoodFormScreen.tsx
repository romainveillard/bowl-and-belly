import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { button } from "../components/ui/forms/button.js";
import { Select } from "../components/ui/forms/Select.js";
import { Card, CardHeading } from "../components/ui/layout/Card.js";
import { FormActions } from "../components/ui/layout/FormActions.js";
import { SubPageHeader } from "../components/ui/layout/PageHeader.js";
import { PhotoPicker } from "../components/PhotoPicker.js";
import { ConfirmDialog } from "../components/ui/overlays/ConfirmDialog.js";
import { ErrorSummary } from "../components/ui/forms/ErrorSummary.js";
import { Field } from "../components/ui/forms/Field.js";
import { Segmented } from "../components/ui/forms/Segmented.js";
import {
  foodTypeLabel,
  portionPlural,
  portionUnit,
  suggestedPortion,
  type SUGGESTED_PORTIONS,
  useFood,
  useFoodTypes,
  useSaveFood,
  useSetFoodArchived,
  type FoodBody,
  type FoodDetail,
  type KcalBackfill,
} from "./foods.js";
import {
  FOOD_FIELD_ORDER,
  foodBodyOf,
  foodFormProblems,
  readFoodForm,
  restateStock,
  stockText,
  type FoodFieldName,
  type FoodFormState,
  type StockValues,
} from "./foodForm.js";
import { formatInputNumber } from "../lib/format.js";
import { petTypeLabel, usePets, usePetTypes } from "../pets/pets.js";
import { useDemo } from "../lib/instance.js";
import { useSelectedPet } from "../pets/selectedPet.js";
import { offeredTypes, optionLabel } from "../settings/types.js";
import { useFormErrors, type CheckedField } from "../lib/useFormErrors.js";
import { KcalUpdateDialog } from "./KcalUpdateDialog.js";
import { PortionCard } from "./PortionCard.js";
import { StockCard } from "./StockCard.js";

function FoodForm({ food, today }: { food: FoodDetail | undefined; today: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data: foodTypes } = useFoodTypes();
  const { data: petTypes } = usePetTypes();
  const demo = useDemo();
  const { pet: selectedPet } = useSelectedPet();
  const save = useSaveFood(food?.id);
  const archive = useSetFoodArchived("archive");
  const [archiving, setArchiving] = useState(false);
  const [askingBackfill, setAskingBackfill] = useState<FoodBody | null>(null);

  const suggestedName = (key: (typeof SUGGESTED_PORTIONS)[number]) => t(`portionName.${key}`);
  const [form, setForm] = useState<FoodFormState>(() => {
    const known = food?.portionName ? suggestedPortion(food.portionName, i18n) : undefined;
    return {
      name: food?.name ?? "",
      brand: food?.brand ?? "",
      photoId: food?.photoId ?? null,
      foodTypeId: food?.foodTypeId ?? null,
      petTypeId: food ? food.petTypeId : undefined,
      kcal: food ? formatInputNumber(food.kcalPerKg / 10, i18n.language) : "",
      per: "100g",
      moisture: food?.moisturePct == null ? "" : String(food.moisturePct),
      usePortion: food ? food.portionName !== null : false,
      portion: known ?? (food?.portionName ? "other" : "pouch"),
      otherPortion: known ? "" : (food?.portionName ?? ""),
      portionG: food?.portionG ? String(food.portionG) : "",
      countIn: food?.stockUnit ?? "portion",
      ...(food ? stockText(food, i18n.language) : { stock: "", stockIn: "g" }),
    };
  });
  const [stockTouched, setStockTouched] = useState(false);
  const update = (patch: Partial<FoodFormState>) =>
    setForm((current) => ({ ...current, ...patch }));
  const set = <Key extends keyof FoodFormState>(key: Key, value: FoodFormState[Key]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const foodTypeId = form.foodTypeId ?? foodTypes?.[0]?.id ?? null;
  const isDry = foodTypes?.find((type) => type.id === foodTypeId)?.systemKey === "dry";
  // A new unit alone keeps the quantity, so it doesn't count as correcting the stock.
  const updateStock = (patch: Partial<StockValues>) => {
    if (patch.stock !== undefined) {
      setStockTouched(true);
    }
    setForm((current) => {
      const { usePortion, portionG } = readFoodForm(current, isDry);
      const grams = usePortion && portionG !== null ? Math.round(portionG) : null;
      return { ...current, ...restateStock(current, patch, grams, i18n.language) };
    });
  };
  // A new food is for the selected pet's kind unless the user says otherwise.
  const petTypeId =
    form.petTypeId === undefined ? (selectedPet?.petTypeId ?? null) : form.petTypeId;

  const values = readFoodForm(form, isDry);
  const { kcal, kcalStored, usePortion, counted } = values;
  const portionName =
    form.portion === "other" ? form.otherPortion.trim() : suggestedName(form.portion);
  const problems = foodFormProblems(form, values, portionName);
  const errors = useFormErrors(problems, FOOD_FIELD_ORDER, "food");
  const errorFor = (field: FoodFieldName) => {
    const problem = errors.problemOf(field);
    return problem && t(`foodForm.errors.${problem}`);
  };
  const field = (name: FoodFieldName): CheckedField => ({
    id: errors.idOf(name),
    error: errorFor(name),
    onBlur: errors.recheck(name),
  });

  const title = food ? t("foodForm.edit") : t("foodForm.add");
  const hasPortions = usePortion && portionName !== "";
  const portionsLabel = hasPortions ? portionPlural(portionName, i18n) : null;

  const send = (body: FoodBody, kcalBackfill: KcalBackfill) =>
    save.mutate(
      { body, keepStock: food !== undefined && !stockTouched, kcalBackfill },
      { onSuccess: () => void navigate("/stock") },
    );

  const submit = () => {
    const body = foodBodyOf(form, values, { foodTypeId, petTypeId, portionName });
    if (errors.reject() || body === null) {
      return;
    }
    if (food?.hasFeeds && food.kcalPerKg !== body.kcalPerKg) {
      setAskingBackfill(body);
    } else {
      send(body, { scope: "none" });
    }
  };

  const archiveButton = food && (
    <button
      type="button"
      className={`${button.dangerGhost} self-center desktop:self-auto`}
      onClick={() => setArchiving(true)}
    >
      {t("foodForm.archive")}
    </button>
  );
  const foodTypeOptions =
    foodTypes &&
    offeredTypes(foodTypes, food?.foodTypeId).map((type) => ({
      value: String(type.id),
      label: optionLabel(foodTypeLabel(type, t), type, t),
    }));
  const perUnit = (per: "100g" | "kg") => t(per === "100g" ? "foodForm.per100" : "foodForm.perKg");
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });

  return (
    <div className="flex min-h-dvh flex-col desktop:min-h-0 desktop:gap-6">
      <SubPageHeader
        title={title}
        phoneLink={{ to: "/stock", label: t("action.close"), close: true }}
        desktopLink={{ to: "/stock", label: t("nav.stock") }}
      />

      <ErrorSummary names={errors.shown.map((problem) => t(`foodForm.errorNames.${problem}`))} />

      <div className="grid flex-1 content-start gap-3.5 px-5 pt-1 pb-4 desktop:grid-cols-2 desktop:items-start desktop:gap-6 desktop:p-0">
        <div className="flex min-w-0 flex-col gap-3.5 desktop:gap-6">
          <Card>
            <CardHeading title={t("foodForm.details")} />
            {!demo && (
              <PhotoPicker
                shape="wide"
                photoId={form.photoId}
                onChange={(photoId) => set("photoId", photoId)}
                label={t("foodForm.addPhoto")}
                alt={t("foodForm.photo")}
                hint={t("foodForm.photoHint")}
                changeLabel={t("foodForm.changePhoto")}
                removeLabel={t("foodForm.removePhoto")}
              />
            )}
            <Field
              label={t("foodForm.brand")}
              placeholder={t("foodForm.brandPlaceholder")}
              value={form.brand}
              onChange={(value) => set("brand", value)}
            />
            <Field
              {...field("name")}
              label={t("foodForm.name")}
              value={form.name}
              onChange={(value) => set("name", value)}
            />
            {foodTypeOptions &&
              foodTypeId !== null &&
              // Two or three types fit as segments; custom ones can make more.
              (foodTypeOptions.length <= 3 ? (
                <Segmented
                  label={t("foodForm.foodType")}
                  value={String(foodTypeId)}
                  onChange={(value) => set("foodTypeId", Number(value))}
                  options={foodTypeOptions}
                />
              ) : (
                <Select
                  label={t("foodForm.foodType")}
                  value={String(foodTypeId)}
                  options={foodTypeOptions}
                  onChange={(value) => set("foodTypeId", Number(value))}
                />
              ))}
            <Select
              label={t("foodForm.for")}
              // Radix reads an empty value as nothing chosen, so "any pet" has a word of its own.
              value={petTypeId === null ? "any" : String(petTypeId)}
              options={[
                ...offeredTypes(petTypes ?? [], food?.petTypeId).map((type) => ({
                  value: String(type.id),
                  label: optionLabel(petTypeLabel(type, t), type, t),
                })),
                { value: "any", label: t("foodForm.anyPet") },
              ]}
              onChange={(value) => set("petTypeId", value === "any" ? null : Number(value))}
            />
          </Card>

          <Card>
            <CardHeading title={t("foodForm.calories")} hint={t("foodForm.caloriesHint")} />
            <div className="flex items-start gap-3">
              <Field
                {...field("kcal")}
                label={t("foodForm.energy")}
                inputMode="decimal"
                suffix={t("common.kcal")}
                value={form.kcal}
                onChange={(value) => set("kcal", value)}
              />
              <Segmented
                label={t("foodForm.per")}
                inline
                value={form.per}
                onChange={(value) => set("per", value)}
                options={[
                  { value: "100g", label: perUnit("100g") },
                  { value: "kg", label: perUnit("kg") },
                ]}
              />
            </div>
            <span className="text-[13px] text-muted-foreground">
              {kcalStored ? t("foodForm.storedAs", { kcal: kcalStored }) : t("foodForm.asPrinted")}
            </span>
          </Card>

          <Card>
            <CardHeading title={t("foodForm.water")} hint={t("foodForm.waterHint")} />
            <Field
              {...field("moisture")}
              label={t("foodForm.moisture")}
              boxClassName="w-[140px]"
              inputMode="decimal"
              suffix="%"
              value={form.moisture}
              onChange={(value) => set("moisture", value)}
              hint={t("foodForm.moistureHint")}
            />
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3.5 desktop:gap-6">
          {!isDry && (
            <PortionCard
              value={form}
              onChange={update}
              nameField={field("portionName")}
              weightField={field("portionG")}
            />
          )}
          <StockCard
            value={form}
            onChange={updateStock}
            portionsLabel={portionsLabel}
            portionUnit={hasPortions ? portionUnit(portionName, i18n) : null}
            counted={counted}
            editing={food !== undefined}
            field={field("stock")}
          />
          <div className="flex justify-center desktop:hidden">{archiveButton}</div>
        </div>
      </div>

      <FormActions
        saveLabel={food ? t("foodForm.saveChanges") : t("foodForm.save")}
        pending={save.isPending}
        onSave={submit}
        cancelTo="/stock"
        start={archiveButton}
      />

      {food && (
        <ConfirmDialog
          open={archiving}
          onOpenChange={setArchiving}
          title={t("foodForm.archiveTitle", { name: food.name })}
          description={t("foodForm.archiveBody")}
          confirmLabel={t("foodForm.archiveConfirm")}
          onConfirm={() => archive.mutate(food.id, { onSuccess: () => void navigate("/stock") })}
        />
      )}
      {food && askingBackfill && kcal !== null && (
        <KcalUpdateDialog
          today={today}
          pending={save.isPending}
          description={t("kcalUpdate.body", {
            name: food.name,
            from: number.format(form.per === "100g" ? food.kcalPerKg / 10 : food.kcalPerKg),
            to: number.format(kcal),
            unit: perUnit(form.per),
          })}
          onSave={(kcalBackfill) => send(askingBackfill, kcalBackfill)}
          onCancel={() => setAskingBackfill(null)}
        />
      )}
    </div>
  );
}

export function FoodFormScreen() {
  const params = useParams();
  const foodId = params.foodId === undefined ? undefined : Number(params.foodId);
  const { data: pets } = usePets();
  const { data: food } = useFood(foodId);

  // The form copies the food into its own state once, so it waits for it.
  if (!pets || (foodId !== undefined && !food)) {
    return null;
  }
  return <FoodForm key={foodId} food={food} today={pets.today} />;
}
