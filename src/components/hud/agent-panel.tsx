"use client";

import { useState, type ReactElement } from "react";
import { useLocale, useTranslations } from "next-intl";
import { canRoleWorkAtStage } from "@/domain/workflow";
import { browserTimeZone, formatDateTime } from "@/lib/datetime";
import { roleAccent, startAgentRun, statusColor } from "@/lib/client-api";
import type { AgentDto, ArtifactDto, LlmMode, ProjectDetailDto } from "@/types/office";

interface AgentPanelProps {
  agent: AgentDto | null;
  project: ProjectDetailDto | null;
  llmConfigured: boolean;
  llmMode: LlmMode;
}

export function AgentPanel({
  agent,
  project,
  llmConfigured,
  llmMode,
}: AgentPanelProps): ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  const [running, setRunning] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  if (!agent) {
    return (
      <aside className="pointer-events-auto w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-4 shadow-[0_24px_80px_rgba(2,8,23,0.75)] backdrop-blur-xl">
        <h2 className="text-sm font-semibold text-white">{t("hud.agent")}</h2>
        <p className="mt-2 text-xs text-slate-300">{t("hud.selectAgent")}</p>
      </aside>
    );
  }

  const latestArtifact = latestForRole(project?.artifacts ?? [], agent);
  const accent = roleAccent(agent.role);
  const agentStatusColor = statusColor(agent.status);
  const canRun =
    Boolean(project) &&
    !running &&
    agent.status !== "WORKING" &&
    project?.currentStage !== "DONE" &&
    project !== null &&
    canRoleWorkAtStage(agent.role, project.currentStage);
  const disabledReasonKey = getDisabledReasonKey({
    agent,
    project,
    llmConfigured,
    running,
  });

  const onRun = async (): Promise<void> => {
    if (!project) {
      return;
    }
    setRunning(true);
    setErrorKey(null);
    try {
      await startAgentRun(project.id, agent.id);
    } catch (error) {
      setErrorKey(error instanceof Error ? error.message : "errors.internal");
    } finally {
      setRunning(false);
    }
  };

  return (
    <aside className="pointer-events-auto flex max-h-[min(78vh,42rem)] w-[min(20rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-4 shadow-[0_24px_80px_rgba(2,8,23,0.75),0_0_30px_rgba(6,182,212,0.08)] backdrop-blur-xl">
      <div className="flex items-center gap-3 border-b border-white/5 pb-3">
        <div
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-slate-950/70 text-sm font-black text-white"
          style={{ borderColor: `${accent}55`, boxShadow: `0 0 24px ${accent}22` }}
        >
          {agent.name.slice(0, 1)}
          <span
            className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#050a16]"
            style={{
              backgroundColor: agentStatusColor,
              boxShadow: `0 0 10px ${agentStatusColor}`,
            }}
          />
        </div>
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-cyan-300/60">
            {t("hud.agentProfile")}
          </p>
          <h2 className="truncate text-sm font-bold text-white">{agent.name}</h2>
          <p className="truncate text-[11px] text-slate-400">{t(`roles.${agent.role}`)}</p>
          <p className="mt-0.5 text-[10px]" style={{ color: agentStatusColor }}>
            {t(`status.${agent.status}`)}
          </p>
        </div>
      </div>
      <div>
        <h3 className="text-[10px] uppercase tracking-wide text-slate-400">
          {t("hud.currentTask")}
        </h3>
        <p className="text-xs text-white">{agent.currentTaskTitle ?? "—"}</p>
      </div>
      {llmMode !== "unconfigured" ? (
        <p
          className={`w-fit rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
            llmMode === "mock"
              ? "border-amber-300/20 bg-amber-400/10 text-amber-200"
              : "border-emerald-300/20 bg-emerald-400/10 text-emerald-200"
          }`}
        >
          {t(`hud.llmMode.${llmMode}`)}
        </p>
      ) : null}
      <div className="min-h-0 flex-1 overflow-auto">
        <h3 className="text-[10px] uppercase tracking-wide text-slate-400">
          {t("hud.latestArtifact")}
        </h3>
        {latestArtifact ? (
          <div className="mt-1">
            <p className="text-xs font-medium text-white">
              {t(`artifactTypes.${latestArtifact.type}`)}
            </p>
            <p className="text-[10px] text-slate-400">
              {formatDateTime(latestArtifact.createdAt, locale, browserTimeZone())}
            </p>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-cyan-300/10 bg-black/40 p-2.5 text-[11px] text-slate-200">
              {latestArtifact.content}
            </pre>
          </div>
        ) : (
          <p className="text-xs text-slate-400">{t("hud.noArtifact")}</p>
        )}
      </div>
      <button
        type="button"
        disabled={!canRun || !llmConfigured}
        title={disabledReasonKey ? t(disabledReasonKey) : undefined}
        onClick={() => void onRun()}
        className="rounded-lg bg-gradient-to-r from-cyan-400 via-sky-400 to-indigo-400 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.2)] transition hover:brightness-110 disabled:opacity-40"
      >
        {running ? t("hud.running") : t("hud.runAgent")}
      </button>
      {disabledReasonKey && !running ? (
        <p className="text-xs text-slate-400">{t(disabledReasonKey)}</p>
      ) : null}
      {errorKey ? <p className="text-xs text-orange-300">{t(errorKey)}</p> : null}
    </aside>
  );
}

function latestForRole(artifacts: ArtifactDto[], agent: AgentDto): ArtifactDto | null {
  const owned = artifacts.filter((artifact) => artifact.agentId === agent.id);
  return owned.at(-1) ?? null;
}

function getDisabledReasonKey(params: {
  agent: AgentDto;
  project: ProjectDetailDto | null;
  llmConfigured: boolean;
  running: boolean;
}): string | null {
  const { agent, project, llmConfigured, running } = params;
  if (running) {
    return null;
  }
  if (!llmConfigured) {
    return "errors.llmNotConfigured";
  }
  if (!project) {
    return "hud.noProjects";
  }
  if (agent.status === "WORKING") {
    return "errors.agentBusy";
  }
  if (project.currentStage === "DONE") {
    return "errors.projectDone";
  }
  if (!canRoleWorkAtStage(agent.role, project.currentStage)) {
    return "errors.stageNotReady";
  }
  return null;
}
