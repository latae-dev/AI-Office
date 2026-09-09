"use client";

import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { canRoleWorkAtStage } from "@/domain/workflow";
import { statusColor } from "@/lib/client-api";
import type { AgentDto, WorkflowStage } from "@/types/office";

interface AgentRosterProps {
  agents: AgentDto[];
  currentStage: WorkflowStage | null;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
}

export function AgentRoster({
  agents,
  currentStage,
  selectedAgentId,
  onSelectAgent,
}: AgentRosterProps): ReactElement {
  const t = useTranslations();

  return (
    <nav
      className="pointer-events-auto flex max-w-[calc(100vw-2rem)] gap-1 overflow-x-auto rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-1.5 shadow-[0_20px_70px_rgba(2,8,23,0.8),0_0_28px_rgba(6,182,212,0.08)] backdrop-blur-xl"
      aria-label={t("hud.team")}
    >
      {agents.map((agent) => {
        const ready =
          currentStage !== null &&
          currentStage !== "DONE" &&
          canRoleWorkAtStage(agent.role, currentStage) &&
          agent.status !== "WORKING";
        return (
        <button
          key={agent.id}
          type="button"
          aria-pressed={selectedAgentId === agent.id}
          aria-label={`${agent.name}, ${t(`roles.${agent.role}`)}, ${t(`status.${agent.status}`)}`}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-2 text-left transition ${
            selectedAgentId === agent.id
              ? "bg-gradient-to-r from-cyan-400/15 to-indigo-400/10 text-white ring-1 ring-cyan-300/25"
              : ready
                ? "bg-emerald-400/[0.06] text-white ring-1 ring-emerald-300/20"
              : "text-slate-300 hover:bg-white/[0.07]"
          }`}
          onClick={() => onSelectAgent(agent.id)}
        >
          <span
            className="h-2.5 w-2.5 rounded-full shadow-[0_0_8px_currentColor]"
            style={{ backgroundColor: statusColor(agent.status), color: statusColor(agent.status) }}
          />
          <span>
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              {agent.name}
              {ready ? (
                <span className="rounded bg-emerald-400/10 px-1 py-0.5 text-[8px] font-bold text-emerald-300">
                  {t("hud.ready")}
                </span>
              ) : null}
            </span>
            <span className="hidden text-[9px] text-slate-400 lg:block">
              {t(`roles.${agent.role}`)}
            </span>
          </span>
        </button>
        );
      })}
    </nav>
  );
}
