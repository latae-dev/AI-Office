"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactElement } from "react";
import { STAGE_ORDER } from "@/domain/workflow";
import { createProject } from "@/lib/client-api";
import type { ProjectDetailDto, ProjectSummaryDto, TaskDto } from "@/types/office";

interface ProjectPanelProps {
  projects: ProjectSummaryDto[];
  selectedProject: ProjectDetailDto | null;
  onSelectProject: (projectId: string) => void;
  onCreated: (projectId: string) => void;
}

export function ProjectPanel({
  projects,
  selectedProject,
  onSelectProject,
  onCreated,
}: ProjectPanelProps): ReactElement {
  const t = useTranslations();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showCreate, setShowCreate] = useState(projects.length === 0);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setSubmitting(true);
    setErrorKey(null);
    try {
      const project = await createProject(name, description);
      setName("");
      setDescription("");
      setShowCreate(false);
      onCreated(project.id);
    } catch (error) {
      setErrorKey(error instanceof Error ? error.message : "errors.internal");
    } finally {
      setSubmitting(false);
    }
  };

  const tasksByStage = groupTasks(selectedProject?.tasks ?? []);
  const completedTasks =
    selectedProject?.tasks.filter((task) => task.status === "DONE").length ?? 0;
  const totalTasks = selectedProject?.tasks.length ?? 0;
  const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <aside className="pointer-events-auto flex max-h-[min(78vh,42rem)] w-[min(20rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-2xl border border-cyan-300/15 bg-[#050a16]/90 p-4 shadow-[0_24px_80px_rgba(2,8,23,0.75),0_0_30px_rgba(6,182,212,0.08)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.25em] text-cyan-300/60">
            {t("hud.missionQueue")}
          </p>
          <h2 className="text-sm font-bold text-white">{t("hud.projects")}</h2>
        </div>
        <span className="rounded-full border border-cyan-300/15 bg-cyan-400/5 px-2 py-0.5 text-[10px] text-cyan-200">
          {projects.length}
        </span>
      </div>
      {projects.length === 0 ? (
        <p className="text-xs text-slate-300">{t("hud.noProjects")}</p>
      ) : (
        <ul className="flex max-h-28 flex-col gap-1 overflow-auto">
          {projects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                className={`w-full rounded-lg px-2 py-1.5 text-left text-xs ${
                  selectedProject?.id === project.id
                    ? "border border-cyan-300/25 bg-cyan-400/10 text-white"
                    : "border border-transparent text-slate-300 hover:border-white/5 hover:bg-white/5"
                }`}
                onClick={() => onSelectProject(project.id)}
              >
                <span className="block font-medium">{project.name}</span>
                <span className="text-[10px] text-slate-400">
                  {t(`stages.${project.currentStage}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedProject ? (
        <div className="rounded-xl border border-cyan-300/10 bg-cyan-400/[0.04] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="text-slate-400">{t("hud.missionProgress")}</span>
            <span className="font-semibold text-cyan-200">{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-400 transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-slate-500">
            {t("hud.tasksCompleted", { completed: completedTasks, total: totalTasks })}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        className="rounded-lg border border-cyan-300/15 bg-cyan-400/[0.05] px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/10"
        onClick={() => setShowCreate((current) => !current)}
      >
        {showCreate ? t("hud.cancel") : t("hud.newProject")}
      </button>

      {showCreate ? (
        <form
          className="flex flex-col gap-2 border-y border-white/5 py-3"
          onSubmit={(event) => void onSubmit(event)}
        >
          <p className="text-xs font-medium text-slate-200">{t("hud.createProject")}</p>
          <input
            aria-label={t("hud.projectName")}
            className="rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-2 text-xs text-white placeholder:text-slate-600"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("hud.projectName")}
            maxLength={120}
            required
          />
          <textarea
            aria-label={t("hud.projectDescription")}
            className="min-h-16 rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-2 text-xs text-white placeholder:text-slate-600"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t("hud.projectDescription")}
            maxLength={4000}
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-gradient-to-r from-cyan-400 to-sky-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.18)] transition hover:brightness-110 disabled:opacity-50"
          >
            {t("hud.submitProject")}
          </button>
          {errorKey ? <p className="text-xs text-orange-300">{t(errorKey)}</p> : null}
        </form>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto">
        <h3 className="mb-2 text-sm font-semibold text-white">{t("hud.tasks")}</h3>
        {!selectedProject || selectedProject.tasks.length === 0 ? (
          <p className="text-xs text-slate-400">{t("hud.noTasks")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {STAGE_ORDER.map((stage) => {
              const tasks = tasksByStage.get(stage) ?? [];
              if (tasks.length === 0) {
                return null;
              }
              return (
                <section key={stage}>
                  <h4 className="text-[10px] uppercase tracking-wide text-slate-400">
                    {t(`stages.${stage}`)}
                  </h4>
                  <ul className="mt-1 flex flex-col gap-1">
                    {tasks.map((task) => (
                      <li
                        key={task.id}
                        className="rounded-lg border border-white/5 bg-gradient-to-r from-white/[0.06] to-transparent px-2.5 py-2"
                      >
                        <p className="text-xs text-white">{task.title}</p>
                        <p className="text-[10px] text-slate-400">
                          {t(`roles.${task.assigneeRole}`)} · {t(`taskStatus.${task.status}`)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

function groupTasks(tasks: TaskDto[]): Map<string, TaskDto[]> {
  const grouped = new Map<string, TaskDto[]>();
  for (const task of tasks) {
    const list = grouped.get(task.stage) ?? [];
    list.push(task);
    grouped.set(task.stage, list);
  }
  return grouped;
}
