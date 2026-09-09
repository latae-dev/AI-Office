"use client";

import type { ReactElement } from "react";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { STAGE_ORDER } from "@/domain/workflow";
import { setLocale, statusColor } from "@/lib/client-api";
import { LOCALES } from "@/i18n/config";
import { AGENT_STATUSES, type WorkflowStage } from "@/types/office";

interface TopBarProps {
  live: boolean;
  currentStage: WorkflowStage | null;
  projectName: string | null;
}

export function TopBar({ live, currentStage, projectName }: TopBarProps): ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2 sm:gap-4 sm:p-4">
      <div className="pointer-events-auto rounded-2xl border border-cyan-300/15 bg-[#050a16]/85 px-3 py-2 shadow-[0_18px_60px_rgba(6,182,212,0.12)] backdrop-blur-xl sm:px-4 sm:py-3">
        <p className="text-[9px] font-semibold uppercase tracking-[0.28em] text-cyan-300/70">
          {t("hud.commandCenter")}
        </p>
        <h1 className="bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-base font-bold text-transparent">
          {t("app.title")}
        </h1>
        <p className="hidden text-[11px] text-slate-400 sm:block">{t("app.subtitle")}</p>
      </div>
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div
          className="flex items-center gap-1 rounded-2xl border border-cyan-300/15 bg-[#050a16]/85 px-2 py-2 shadow-[0_18px_60px_rgba(6,182,212,0.1)] backdrop-blur-xl sm:gap-2 sm:px-3"
          aria-live="polite"
        >
          <span
            className={`h-2 w-2 rounded-full ${live ? "bg-emerald-400" : "bg-slate-500"}`}
            aria-hidden="true"
          />
          <span className="hidden text-xs text-slate-200 sm:inline">
            {live ? t("hud.connectionLive") : t("hud.connectionOff")}
          </span>
          {LOCALES.map((item) => (
            <button
              key={item}
              type="button"
              aria-current={locale === item ? "true" : undefined}
              className={`rounded-md px-2 py-1 text-xs ${
                locale === item ? "bg-white/15 text-white" : "text-slate-400"
              }`}
              onClick={() => {
                void setLocale(item).then(() => router.refresh());
              }}
            >
              {t(`locale.${item}`)}
            </button>
          ))}
        </div>
        <div className="pointer-events-auto absolute left-1/2 top-4 hidden max-w-[52vw] -translate-x-1/2 flex-col items-center gap-1 rounded-2xl border border-cyan-300/15 bg-[#050a16]/85 px-4 py-2 shadow-[0_18px_60px_rgba(6,182,212,0.12)] backdrop-blur-xl lg:flex">
          <p className="max-w-72 truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200">
            {projectName ?? t("hud.noActiveProject")}
          </p>
          <div className="flex flex-wrap justify-center gap-1">
          {STAGE_ORDER.map((stage) => {
            const active = currentStage === stage;
            return (
              <span
                key={stage}
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  active ? "bg-sky-400/20 text-sky-200" : "text-slate-400"
                }`}
              >
                {t(`stages.${stage}`)}
              </span>
            );
          })}
          </div>
          <div className="hidden items-center gap-2 xl:flex">
          <span className="mx-1 h-4 w-px bg-white/10" />
          {AGENT_STATUSES.map((status) => (
            <span key={status} className="hidden items-center gap-1 text-[10px] text-slate-300 lg:flex">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusColor(status) }}
              />
              {t(`status.${status}`)}
            </span>
          ))}
          </div>
        </div>
      </div>
    </header>
  );
}
