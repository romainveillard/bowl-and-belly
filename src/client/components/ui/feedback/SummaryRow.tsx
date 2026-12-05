import type { ReactNode } from "react";

/** "Eaten · 18 g, 67 kcal": the result a sheet will save, under its fields. */
export function SummaryRow({
  label,
  detail,
  warning = false,
  children,
}: {
  label: string;
  /** How the result came about, on a smaller line under the label. */
  detail?: string | null;
  warning?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[10px] bg-muted px-3.5 py-3 text-sm tabular-nums">
      {detail === undefined ? (
        <span className="text-muted-foreground">{label}</span>
      ) : (
        <span className="flex flex-col gap-0.5">
          <span>{label}</span>
          {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
        </span>
      )}
      <span
        className={`flex-none font-semibold ${detail === undefined ? "" : "text-base"} ${warning ? "text-warning-strong" : ""}`}
      >
        {children}
      </span>
    </div>
  );
}
