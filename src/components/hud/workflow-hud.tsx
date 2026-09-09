"use client";

import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_ORDER } from "@/domain/workflow";
import type { WorkflowStage } from "@/types/office";

interface WorkflowHudProps {
  currentStage: WorkflowStage | null;
  projectName: string | null;
}

export function WorkflowHud({
  currentStage,
  projectName,
}: WorkflowHudProps): ReactElement {
  const t = useTranslations();
  const currentIndex = currentStage ? STAGE_ORDER.indexOf(currentStage) : -1;

  return (
    <section
      className="pointer-events-auto rounded-xl border border-emerald-200/10 bg-[#0b1110]/90 px-3 py-2 backdrop-blur-xl"
      aria-label={t("hud.missionProgress")}
    >
      <p className="mb-1 max-w-72 truncate text-center text-[9px] font-semibold uppercase tracking-[0.18em] text-emerald-100/65">
        {projectName ?? t("hud.noActiveProject")}
      </p>
      <ol className="flex items-center">
        {STAGE_ORDER.map((stage, index) => {
          const current = stage === currentStage;
          const complete = currentIndex > index;
          return (
            <li key={stage} className="flex items-center">
              {index > 0 ? (
                <span
                  className={`h-px w-3 sm:w-5 ${
                    complete || current ? "bg-emerald-400/55" : "bg-white/10"
                  }`}
                  aria-hidden="true"
                />
              ) : null}
              <span
                className={`rounded-md px-1.5 py-1 text-[9px] sm:px-2 ${
                  current
                    ? "bg-emerald-400/15 font-semibold text-emerald-100"
                    : complete
                      ? "text-emerald-300/75"
                      : "text-slate-500"
                }`}
                aria-current={current ? "step" : undefined}
              >
                {t(`stages.${stage}`)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
