"use client";

import { useState, type ReactElement } from "react";
import { useLocale, useTranslations } from "next-intl";
import { canRoleWorkAtStage, hasClaimableWork } from "@/domain/workflow";
import { isDeveloperFixingBugs } from "@/domain/handoff";
import { browserTimeZone, formatDateTime } from "@/lib/datetime";
import { startAgentRun, statusColor } from "@/lib/client-api";
import type { AgentDto, ArtifactDto, LlmMode, ProjectDetailDto, TaskDto } from "@/types/office";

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
      <aside className="pointer-events-auto w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-white/8 bg-[#0b0d10]/92 p-4 backdrop-blur-xl">
        <p className="text-[11px] font-medium text-white">{t("hud.agentStatus")}</p>
        <p className="mt-3 text-xs leading-5 text-slate-400">{t("hud.selectAgent")}</p>
      </aside>
    );
  }

  const latestArtifact = latestForRole(project?.artifacts ?? [], agent);
  const assignedTask = latestTaskForRole(project?.tasks ?? [], agent);
  const latestRun = latestRunForAgent(project, agent.id);
  const agentStatusColor = statusColor(agent.status);
  const canRun =
    Boolean(project) &&
    !running &&
    agent.status !== "WORKING" &&
    project?.currentStage !== "DONE" &&
    project !== null &&
    hasClaimableWork(agent.role, project.currentStage, project.tasks);
  const disabledReasonKey = getDisabledReasonKey({
    agent,
    project,
    llmConfigured,
    running,
  });
  const fixingBug = isDeveloperFixingBugs(agent.role, project);
  const isDeveloper =
    agent.role === "FRONTEND_DEVELOPER" || agent.role === "BACKEND_DEVELOPER";
  const liveStatusKey = fixingBug
    ? agent.status === "WORKING" || running
      ? "hud.statusLive.FIXING_BUG"
      : canRun
        ? "hud.statusLive.READY_BUGFIX"
        : "hud.statusLive.WAITING_BUGFIX"
    : isDeveloper && (agent.status === "WORKING" || running)
      ? "hud.statusLive.BUILDING"
      : canRun
        ? "hud.statusLive.READY"
        : `hud.statusLive.${agent.status}`;
  const statusTone = fixingBug ? "#f87171" : agentStatusColor;
  const progress = agentProgress({
    running,
    status: agent.status,
    task: assignedTask,
    hasArtifact: Boolean(latestArtifact),
  });
  const currentWork =
    agent.currentTaskTitle ?? assignedTask?.title ?? t("hud.noCurrentTask");
  const lastRound = latestArtifact
    ? formatDateTime(latestArtifact.createdAt, locale, browserTimeZone())
    : latestRun?.finishedAt
      ? formatDateTime(latestRun.finishedAt, locale, browserTimeZone())
      : "—";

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
    <aside className="pointer-events-auto flex max-h-[min(78vh,42rem)] w-[min(20rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-2xl border border-white/8 bg-[#0b0d10]/92 p-4 backdrop-blur-xl">
      <div>
        <p className="text-[11px] font-medium text-white">{t("hud.agentStatus")}</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">{agent.name}</h2>
        <p className="mt-1 text-xs text-slate-400">{t(`hud.roleDuty.${agent.role}`)}</p>
      </div>

      <div
        className="flex items-center gap-2 rounded-md border px-2.5 py-2"
        style={{ borderColor: `${statusTone}55` }}
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: statusTone }}
        />
        <p className="text-[11px] font-medium" style={{ color: statusTone }}>
          {t(liveStatusKey)}
        </p>
      </div>

      <dl className="space-y-2 border-t border-white/8 pt-3 text-[11px]">
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400">{t("hud.currentTask")}</dt>
          <dd className="max-w-[10rem] text-right text-slate-100">
            <span className="block">{currentWork}</span>
            {agent.currentProjectName ? (
              <span className="mt-0.5 block text-slate-400">
                {t("hud.workingOnProject", { name: agent.currentProjectName })}
              </span>
            ) : null}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3">
          <dt className="text-slate-400">{t("hud.lastRound")}</dt>
          <dd className="text-right text-slate-100">{lastRound}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-400">{t("hud.progress")}</dt>
          <dd className="font-medium text-white">{progress}%</dd>
        </div>
      </dl>

      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-sky-300 transition-[width] duration-500"
          style={{ width: `${progress}%` }}
        />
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
        <h3 className="text-[10px] uppercase tracking-wide text-slate-500">
          {t("hud.latestArtifact")}
        </h3>
        {latestArtifact ? (
          <div className="mt-1">
            <p className="text-xs font-medium text-white">
              {t(`artifactTypes.${latestArtifact.type}`)}
            </p>
            {latestArtifact.approvalStatus ? (
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-amber-200/80">
                {t(`approval.status.${latestArtifact.approvalStatus}`)}
              </p>
            ) : null}
            <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-white/8 bg-black/40 p-2.5 text-[11px] text-slate-200">
              {latestArtifact.content}
            </pre>
          </div>
        ) : (
          <p className="mt-1 text-xs text-slate-500">{t("hud.noArtifact")}</p>
        )}
      </div>

      <button
        type="button"
        disabled={!canRun || !llmConfigured}
        title={disabledReasonKey ? t(disabledReasonKey) : undefined}
        onClick={() => void onRun()}
        className="rounded-lg bg-sky-300 px-3 py-2.5 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
      >
        {running ? t("hud.running") : t("hud.runAgent")}
      </button>
      {disabledReasonKey && !running ? (
        <p className="text-xs text-slate-500">{t(disabledReasonKey)}</p>
      ) : null}
      {errorKey ? <p className="text-xs text-orange-300">{t(errorKey)}</p> : null}
      <p className="text-[10px] leading-4 text-slate-500">{t("hud.selectAgent")}</p>
    </aside>
  );
}

function latestForRole(artifacts: ArtifactDto[], agent: AgentDto): ArtifactDto | null {
  const owned = artifacts.filter((artifact) => artifact.agentId === agent.id);
  return owned.at(-1) ?? null;
}

function latestTaskForRole(tasks: TaskDto[], agent: AgentDto): TaskDto | null {
  const owned = tasks.filter((task) => task.assigneeRole === agent.role);
  return owned.at(-1) ?? null;
}

function latestRunForAgent(
  project: ProjectDetailDto | null,
  agentId: string,
): ProjectDetailDto["runs"][number] | null {
  if (!project) {
    return null;
  }
  const owned = project.runs.filter((run) => run.agentId === agentId);
  return owned.at(-1) ?? null;
}

function agentProgress(params: {
  running: boolean;
  status: AgentDto["status"];
  task: TaskDto | null;
  hasArtifact: boolean;
}): number {
  if (params.task?.status === "DONE" || params.hasArtifact) {
    return 100;
  }
  if (params.running || params.status === "WORKING") {
    return 82;
  }
  if (params.status === "REVIEWING") {
    return 64;
  }
  if (params.status === "BLOCKED") {
    return 28;
  }
  if (params.task?.status === "IN_PROGRESS") {
    return 46;
  }
  if (params.task) {
    return 12;
  }
  return 0;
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
  if (
    project.approvals.some(
      (approval) =>
        approval.role === agent.role && approval.status === "PENDING",
    )
  ) {
    return "errors.approvalPending";
  }
  if (!hasClaimableWork(agent.role, project.currentStage, project.tasks)) {
    return canRoleWorkAtStage(agent.role, project.currentStage)
      ? "errors.noClaimableTask"
      : "errors.stageNotReady";
  }
  return null;
}
