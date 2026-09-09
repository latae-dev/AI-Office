"use client";

import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { CameraView } from "@/types/office";

interface CameraToolbarProps {
  view: CameraView;
  canFocusAgent: boolean;
  onChange: (view: CameraView) => void;
}

const VIEWS: CameraView[] = ["OVERVIEW", "WORKFLOW", "AGENT"];

export function CameraToolbar({
  view,
  canFocusAgent,
  onChange,
}: CameraToolbarProps): ReactElement {
  const t = useTranslations();

  return (
    <div
      className="pointer-events-auto flex items-center gap-1 rounded-xl border border-cyan-300/15 bg-[#050a16]/85 p-1 shadow-[0_18px_60px_rgba(6,182,212,0.1)] backdrop-blur-xl"
      role="group"
      aria-label={t("camera.title")}
    >
      {VIEWS.map((item) => {
        const disabled = item === "AGENT" && !canFocusAgent;
        return (
          <button
            key={item}
            type="button"
            disabled={disabled}
            aria-pressed={view === item}
            className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition sm:px-3 ${
              view === item
                ? "bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/25"
                : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
            } disabled:cursor-not-allowed disabled:opacity-30`}
            onClick={() => onChange(item)}
          >
            {t(`camera.${item}`)}
          </button>
        );
      })}
    </div>
  );
}
