"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type ReactElement } from "react";

const ONBOARDING_DISMISSED_KEY = "aioffice.onboarding.dismissed";
import { useTranslations } from "next-intl";
import { AgentPanel } from "@/components/hud/agent-panel";
import { AgentRoster } from "@/components/hud/agent-roster";
import { CameraToolbar } from "@/components/hud/camera-toolbar";
import { ProjectPanel } from "@/components/hud/project-panel";
import { TopBar } from "@/components/hud/top-bar";
import { useOfficeStream } from "@/hooks/use-office-stream";
import type { CameraView } from "@/types/office";

const OfficeCanvas = dynamic(
  () => import("@/components/office/office-canvas").then((mod) => mod.OfficeCanvas),
  { ssr: false },
);

export function OfficeExperience(): ReactElement {
  const t = useTranslations();
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [cameraView, setCameraView] = useState<CameraView>("OVERVIEW");
  const [mobilePanel, setMobilePanel] = useState<"projects" | "agent" | null>(null);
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
    completeHandoff,
  } = useOfficeStream(projectId);

  const selectedAgent = useMemo(
    () => snapshot?.agents.find((agent) => agent.id === selectedAgentId) ?? null,
    [snapshot, selectedAgentId],
  );
  const handoffAgents = useMemo(() => {
    if (!activeHandoff || !snapshot) {
      return null;
    }
    const from = snapshot.agents.find((agent) => agent.id === activeHandoff.fromAgentId);
    const to = snapshot.agents.find((agent) => agent.id === activeHandoff.toAgentId);
    return from && to ? { from, to } : null;
  }, [activeHandoff, snapshot]);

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
  };

  const dismissOnboarding = (): void => {
    setOnboardingDismissed(true);
    sessionStorage.setItem(ONBOARDING_DISMISSED_KEY, "1");
  };

  const openProjectCreation = (): void => {
    dismissOnboarding();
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
        currentStage={snapshot.selectedProject?.currentStage ?? null}
        selectedAgentId={selectedAgentId}
        cameraView={cameraView}
        activeHandoff={activeHandoff}
        onHandoffComplete={completeHandoff}
        onSelectAgent={selectAgent}
      />
      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(2,4,12,0.5)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent" />
      {handoffAgents ? (
        <div
          className="pointer-events-none absolute left-1/2 top-32 z-30 -translate-x-1/2 rounded-full border border-cyan-300/20 bg-cyan-950/80 px-4 py-2 text-xs font-semibold text-cyan-50 shadow-[0_0_30px_rgba(34,211,238,0.18)] backdrop-blur-xl"
          role="status"
          aria-live="polite"
        >
          {t("hud.handoff", {
            from: handoffAgents.from.name,
            to: handoffAgents.to.name,
          })}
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
      <TopBar
        live={live}
        currentStage={snapshot.selectedProject?.currentStage ?? null}
        projectName={snapshot.selectedProject?.name ?? null}
      />
      <div className="absolute left-1/2 top-20 z-20 -translate-x-1/2 lg:bottom-20 lg:top-auto">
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
          onSelectProject={selectProject}
          onCreated={selectProject}
        />
      </div>
      <div className="pointer-events-none absolute bottom-4 right-4 z-20 hidden md:block">
        <AgentPanel
          key={selectedAgent?.id ?? "no-agent"}
          agent={selectedAgent}
          project={snapshot.selectedProject}
          llmConfigured={snapshot.llmConfigured}
          llmMode={snapshot.llmMode}
        />
      </div>
      <div
        className={`absolute bottom-16 left-1/2 z-20 -translate-x-1/2 md:hidden lg:bottom-4 lg:flex ${
          mobilePanel ? "hidden lg:flex" : "flex"
        }`}
      >
        <AgentRoster
          agents={snapshot.agents}
          currentStage={snapshot.selectedProject?.currentStage ?? null}
          selectedAgentId={selectedAgentId}
          onSelectAgent={(agentId) => selectAgent(agentId)}
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-16 z-30 flex justify-center md:hidden">
        {mobilePanel === "projects" ? (
          <ProjectPanel
            projects={snapshot.projects}
            selectedProject={snapshot.selectedProject}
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
      </div>
      <nav
        className="pointer-events-auto absolute inset-x-4 bottom-3 z-40 grid grid-cols-2 gap-2 rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-1.5 shadow-[0_20px_70px_rgba(2,8,23,0.8)] backdrop-blur-xl md:hidden"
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
      </nav>
      {errorKey ? (
        <p
          className="absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-lg bg-orange-500/20 px-3 py-1 text-xs text-orange-100"
          role="status"
          aria-live="polite"
        >
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
