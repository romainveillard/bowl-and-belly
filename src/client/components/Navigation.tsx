import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { links } from "../links.js";
import {
  HeartIcon,
  HistoryIcon,
  InsightsIcon,
  LogoMark,
  PetsIcon,
  SettingsIcon,
  StockIcon,
  TodayIcon,
} from "./icons.js";

// An edge version's commit hash doesn't fit the sidebar, so it shows on hover.
const sidebarVersion = APP_VERSION.replace(/-g[0-9a-f]+$/, "");

const tabs = [
  { to: "/", label: "nav.today", Icon: TodayIcon },
  { to: "/history", label: "nav.history", Icon: HistoryIcon },
  { to: "/insights", label: "nav.insights", Icon: InsightsIcon },
  { to: "/stock", label: "nav.stock", Icon: StockIcon },
  { to: "/pets", label: "nav.pets", Icon: PetsIcon },
] as const;

export function BottomNav() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t("nav.label")}
      className="sticky bottom-0 flex border-t border-border bg-card pb-[env(safe-area-inset-bottom)] desktop:hidden"
    >
      {tabs.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className="group relative flex flex-1 flex-col items-center gap-1 pt-2 pb-2.5 text-caption font-medium text-muted-foreground before:absolute before:top-0 before:left-1/2 before:h-[3px] before:w-6 before:-translate-x-1/2 before:rounded-b-full aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:before:bg-primary-strong"
        >
          <span className="flex h-[30px] w-14 items-center justify-center rounded-full group-aria-[current=page]:bg-accent-soft">
            <Icon />
          </span>
          {t(label)}
        </NavLink>
      ))}
    </nav>
  );
}

// The current tab's bar sits on the white beside its pill, where it keeps 3:1.
const sideLink =
  "relative flex h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-muted-foreground before:absolute before:top-2.5 before:bottom-2.5 before:-left-2.5 before:w-[3px] before:rounded-full hover:not-aria-[current=page]:bg-muted hover:not-aria-[current=page]:text-foreground aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:before:bg-primary-strong";

export function Sidebar() {
  const { t } = useTranslation();

  return (
    <aside className="sticky top-0 flex h-dvh flex-col gap-1.5 border-r border-border bg-card px-4 pt-6 pb-3 max-desktop:hidden">
      <div className="flex items-center gap-2.5 px-2 pb-5">
        <LogoMark />
        <span className="font-display text-[20px] font-semibold tracking-[-0.3px]">
          Bowl <span className="text-wordmark-accent">&amp;</span> Belly
        </span>
      </div>
      <nav aria-label={t("nav.label")} className="flex flex-1 flex-col gap-1">
        {tabs.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={sideLink}>
            <Icon size={20} />
            {t(label)}
          </NavLink>
        ))}
      </nav>
      <NavLink to="/settings" className={sideLink}>
        <SettingsIcon size={20} />
        {t("nav.settings")}
      </NavLink>
      <span className="flex items-center justify-center gap-1.5 px-3 pt-0.5 text-caption text-muted-foreground">
        <span title={sidebarVersion === APP_VERSION ? undefined : APP_VERSION}>
          {t("nav.version", { version: sidebarVersion })}
        </span>
        {links.support && (
          <>
            <span aria-hidden="true">·</span>
            <a
              href={links.support}
              target="_blank"
              rel="noopener"
              aria-label={t("about.support")}
              className="inline-flex items-center gap-[3px] font-semibold text-support"
            >
              <HeartIcon size={13} />
              {t("nav.support")}
            </a>
          </>
        )}
      </span>
    </aside>
  );
}
