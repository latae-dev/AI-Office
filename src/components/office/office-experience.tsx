"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type ReactElement } from "react";

const ONBOARDING_DISMISSED_KEY = "aioffice.onboarding.dismissed";
import { useLocale, useTranslations } from "next-intl";
import { AgentPanel } from "@/components/hud/agent-panel";
import { AgentRoster } from "@/components/hud/agent-roster";
import { ApprovalPanel } from "@/components/hud/approval-panel";
import { CameraToolbar } from "@/components/hud/camera-toolbar";
import { ProjectPanel, type ProjectShelf } from "@/components/hud/project-panel";
import { TopBar } from "@/components/hud/top-bar";
import { WorkflowHud } from "@/components/hud/workflow-hud";
import { useOfficeStream } from "@/hooks/use-office-stream";
import { useWorkflowPipeline } from "@/hooks/use-workflow-pipeline";
import type { CameraView } from "@/types/office";

const OfficeCanvas = dynamic(
  () => import("@/components/office/office-canvas").then((mod) => mod.OfficeCanvas),
  { ssr: false },
);

export function OfficeExperience(): ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [cameraView, setCameraView] = useState<CameraView>("OVERVIEW");
  const [mobilePanel, setMobilePanel] = useState<
    "projects" | "agent" | "approvals" | null
  >(null);
  const [projectShelf, setProjectShelf] = useState<ProjectShelf>("active");
  const [onboardingDismissed, setOnboardingDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      sessionStorage.getItem(ONBOARDING_DISMISSED_KEY) === "1",
  );
  const {
    snapshot,
    loading,
    errorKey,
    live,
    activeHandoff,
    activeDelivery,
    activeDeliveries,
    deliveryAgentIds,
    completeHandoff,
  } = useOfficeStream(projectId);
  const pipelineErrorKey = useWorkflowPipeline(snapshot, deliveryAgentIds);

  const selectedAgent = useMemo(
    () => snapshot?.agents.find((agent) => agent.id === selectedAgentId) ?? null,
    [snapshot, selectedAgentId],
  );
  const hasPendingApproval =
    (snapshot?.selectedProject?.pendingApprovalCount ?? 0) > 0;
  const pendingReviewCount =
    snapshot?.projects.reduce(
      (total, project) => total + project.pendingApprovalCount,
      0,
    ) ?? 0;
  const handoffAgents = useMemo(() => {
    if (!activeHandoff || !snapshot) {
      return null;
    }
    const from = snapshot.agents.find((agent) => agent.id === activeHandoff.fromAgentId);
    const toNames = activeDelivery
      .map((item) =>
        item.toAgentId
          ? snapshot.agents.find((agent) => agent.id === item.toAgentId)?.name
          : null,
      )
      .filter((name): name is string => Boolean(name));
    return from
      ? {
          from,
          to:
            toNames.length > 0
              ? new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
                  toNames,
                )
              : null,
        }
      : null;
  }, [activeDelivery, activeHandoff, locale, snapshot]);

  const selectAgent = (agentId: string | null): void => {
    setSelectedAgentId(agentId);
    if (agentId) {
      setCameraView("AGENT");
      setMobilePanel("agent");
    }
  };

  const selectProject = (selectedProjectId: string): void => {
    setProjectId(selectedProjectId);
    setSelectedAgentId(null);
    setCameraView("OVERVIEW");
    const selected = snapshot?.projects.find((project) => project.id === selectedProjectId);
    if (selected?.currentStage === "DONE") {
      setProjectShelf("archive");
    } else if ((selected?.pendingApprovalCount ?? 0) > 0) {
      setProjectShelf("review");
      setMobilePanel("approvals");
    } else {
      setProjectShelf("active");
    }
  };

  const openArchive = (): void => {
    setProjectShelf("archive");
    setMobilePanel("projects");
    setSelectedAgentId(null);
    setCameraView("OVERVIEW");
  };

  const dismissOnboarding = (): void => {
    setOnboardingDismissed(true);
    sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, "1");
  };

  const openProjectCreation = (): void => {
    dismissOnboarding();
    setProjectShelf("active");
    setMobilePanel("projects");
  };

  if (loading && !snapshot) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 text-sm text-slate-300">
        {t("loading.office")}
      </div>
    );
  }

  if (errorKey && !snapshot) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 text-sm text-orange-300">
        {t(errorKey)}
      </div>
    );
  }

  if (!snapshot || snapshot.agents.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 text-sm text-slate-300">
        {t("empty.office")}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      <OfficeCanvas
        agents={snapshot.agents}
        selectedAgentId={selectedAgentId}
        cameraView={cameraView}
        activeDeliveries={activeDeliveries}
        selectedProject={snapshot.selectedProject}
        onHandoffComplete={(handoffId) => {
          const completedHandoff = activeDeliveries
            .flat()
            .find((handoff) => handoff.id === handoffId);
          if (completedHandoff?.kind === "ARCHIVE") {
            openArchive();
          }
          completeHandoff(handoffId);
        }}
        onSelectAgent={selectAgent}
        onOpenArchive={openArchive}
      />
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(2,4,12,0.5)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
      {handoffAgents ? (
        <div
          className="pointer-events-none absolute left-1/2 top-32 z-30 -translate-x-1/2 rounded-full border border-cyan-300/20 bg-cyan-950/80 px-4 py-2 text-xs font-semibold text-cyan-50 shadow-[0_0_30px_rgba(34,211,238,0.18)] backdrop-blur-xl"
          role="status"
          aria-live="polite"
        >
          {t(
            activeHandoff?.kind === "ARCHIVE"
              ? "hud.archiveWalk"
              : activeHandoff?.kind === "REWORK"
                ? "hud.qaRework"
                : "hud.handoff",
            {
              from: handoffAgents.from.name,
              to: handoffAgents.to ?? t("hud.openArchive"),
            },
          )}
        </div>
      ) : null}
      {!snapshot.selectedProject && !onboardingDismissed ? (
        <>
          <button
            type="button"
            className="pointer-events-auto absolute inset-0 z-20 bg-slate-950/55 backdrop-blur-[2px]"
            aria-label={t("hud.closeOnboarding")}
            onClick={dismissOnboarding}
          />
          <section className="pointer-events-auto absolute left-1/2 top-1/2 z-30 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-cyan-300/20 bg-[#050a16]/90 p-6 text-center shadow-[0_30px_100px_rgba(2,8,23,0.9),0_0_50px_rgba(6,182,212,0.12)] backdrop-blur-xl">
            <button
              type="button"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-sm text-slate-400 transition hover:border-cyan-300/30 hover:bg-white/5 hover:text-white"
              aria-label={t("hud.closeOnboarding")}
              onClick={dismissOnboarding}
            >
              ×
            </button>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-400/10 text-xl text-cyan-200">
              ◇
            </div>
            <h2 className="text-lg font-bold text-white">{t("hud.createFirstMission")}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">{t("hud.noProjects")}</p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-[0_0_25px_rgba(34,211,238,0.2)]"
                onClick={openProjectCreation}
              >
                {t("hud.startMission")}
              </button>
              <button
                type="button"
                className="rounded-xl border border-white/10 px-5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-cyan-300/20 hover:bg-white/5 hover:text-white"
                onClick={dismissOnboarding}
              >
                {t("hud.skipOnboarding")}
              </button>
            </div>
          </section>
        </>
      ) : null}
      <TopBar live={live} />
      <div className="absolute left-1/2 top-20 z-20 -translate-x-1/2">
        <CameraToolbar
          view={cameraView}
          canFocusAgent={Boolean(selectedAgentId)}
          onChange={setCameraView}
        />
      </div>
      <div className="pointer-events-none absolute bottom-4 left-4 z-40 hidden md:block">
        <ProjectPanel
          projects={snapshot.projects}
          selectedProject={snapshot.selectedProject}
          shelf={projectShelf}
          onShelfChange={setProjectShelf}
          onSelectProject={selectProject}
          onCreated={selectProject}
        />
      </div>
      <div className="pointer-events-none absolute bottom-4 right-4 z-20 hidden md:block">
        {hasPendingApproval && snapshot.selectedProject ? (
          <ApprovalPanel project={snapshot.selectedProject} />
        ) : (
          <AgentPanel
            key={selectedAgent?.id ?? "no-agent"}
            agent={selectedAgent}
            project={snapshot.selectedProject}
            llmConfigured={snapshot.llmConfigured}
            llmMode={snapshot.llmMode}
          />
        )}
      </div>
      <div
        className={`absolute bottom-16 left-1/2 z-20 -translate-x-1/2 md:hidden lg:bottom-20 lg:flex ${
          mobilePanel ? "hidden lg:flex" : "flex"
        }`}
      >
        <AgentRoster
          agents={snapshot.agents}
          project={snapshot.selectedProject}
          claimableWork={snapshot.claimableWork}
          deliveryAgentIds={deliveryAgentIds}
          selectedAgentId={selectedAgentId}
          onSelectAgent={(agentId) => selectAgent(agentId)}
        />
      </div>
      <div className="absolute bottom-3 left-1/2 z-20 hidden -translate-x-1/2 lg:block">
        <WorkflowHud
          currentStage={snapshot.selectedProject?.currentStage ?? null}
          projectName={snapshot.selectedProject?.name ?? null}
          pendingApprovalCount={
            snapshot.selectedProject?.pendingApprovalCount ?? 0
          }
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-16 z-30 flex justify-center md:hidden">
        {mobilePanel === "projects" ? (
          <ProjectPanel
            projects={snapshot.projects}
            selectedProject={snapshot.selectedProject}
            shelf={projectShelf}
            onShelfChange={setProjectShelf}
            onSelectProject={selectProject}
            onCreated={selectProject}
          />
        ) : null}
        {mobilePanel === "agent" ? (
          <AgentPanel
            key={selectedAgent?.id ?? "no-agent-mobile"}
            agent={selectedAgent}
            project={snapshot.selectedProject}
            llmConfigured={snapshot.llmConfigured}
            llmMode={snapshot.llmMode}
          />
        ) : null}
        {mobilePanel === "approvals" &&
        hasPendingApproval &&
        snapshot.selectedProject ? (
          <ApprovalPanel project={snapshot.selectedProject} />
        ) : null}
      </div>
      <nav
        className="pointer-events-auto absolute inset-x-4 bottom-3 z-40 grid grid-cols-3 gap-2 rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-1.5 shadow-[0_20px_70px_rgba(2,8,23,0.8)] backdrop-blur-xl md:hidden"
        aria-label={t("hud.mobileNavigation")}
      >
        <button
          type="button"
          aria-pressed={mobilePanel === "projects"}
          className={`rounded-xl px-3 py-2 text-xs font-medium ${
            mobilePanel === "projects"
              ? "bg-gradient-to-r from-cyan-400/20 to-sky-400/10 text-cyan-100"
              : "text-slate-300"
          }`}
          onClick={() =>
            setMobilePanel((current) => (current === "projects" ? null : "projects"))
          }
        >
          {t("hud.projects")}
        </button>
        <button
          type="button"
          aria-pressed={mobilePanel === "agent"}
          className={`rounded-xl px-3 py-2 text-xs font-medium ${
            mobilePanel === "agent"
              ? "bg-gradient-to-r from-cyan-400/20 to-indigo-400/10 text-cyan-100"
              : "text-slate-300"
          }`}
          onClick={() => setMobilePanel((current) => (current === "agent" ? null : "agent"))}
        >
          {t("hud.team")}
        </button>
        <button
          type="button"
          disabled={pendingReviewCount === 0}
          aria-pressed={
            mobilePanel === "approvals" ||
            (mobilePanel === "projects" && projectShelf === "review")
          }
          className={`rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-35 ${
            mobilePanel === "approvals" ||
            (mobilePanel === "projects" && projectShelf === "review")
              ? "bg-gradient-to-r from-amber-400/20 to-orange-400/10 text-amber-100"
              : "text-slate-300"
          }`}
          onClick={() => {
            if (hasPendingApproval) {
              setMobilePanel((current) =>
                current === "approvals" ? null : "approvals",
              );
              return;
            }
            setProjectShelf("review");
            setMobilePanel((current) =>
              current === "projects" ? null : "projects",
            );
          }}
        >
          {t("approval.mobileTab", {
            count: pendingReviewCount,
          })}
        </button>
      </nav>
      {errorKey || pipelineErrorKey ? (
        <p
          className="absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-lg bg-orange-500/20 px-3 py-1 text-xs text-orange-100"
          role="status"
          aria-live="polite"
        >
          {t(errorKey ?? pipelineErrorKey ?? "errors.internal")}
        </p>
      ) : null}
    </div>
  );
}
