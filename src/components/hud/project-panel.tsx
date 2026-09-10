"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactElement } from "react";
import { collectDeliveryFiles, findPreviewHtml } from "@/domain/artifact-files";
import { isDeveloperFixingBugs } from "@/domain/handoff";
import { STAGE_ORDER } from "@/domain/workflow";
import { createProject, downloadProjectDelivery, projectPreviewUrl } from "@/lib/client-api";
import { browserTimeZone, formatDateTime } from "@/lib/datetime";
import type { ProjectDetailDto, ProjectSummaryDto, TaskDto } from "@/types/office";

export type ProjectShelf = "active" | "review" | "archive";

interface ProjectPanelProps {
  projects: ProjectSummaryDto[];
  selectedProject: ProjectDetailDto | null;
  shelf: ProjectShelf;
  onShelfChange: (shelf: ProjectShelf) => void;
  onSelectProject: (projectId: string) => void;
  onCreated: (projectId: string) => void;
}

export function ProjectPanel({
  projects,
  selectedProject,
  shelf,
  onShelfChange,
  onSelectProject,
  onCreated,
}: ProjectPanelProps): ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showCreate, setShowCreate] = useState(projects.length === 0);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const activeProjects = projects.filter((project) => project.currentStage !== "DONE");
  const reviewProjects = projects.filter((project) => project.pendingApprovalCount > 0);
  const archivedProjects = projects.filter((project) => project.currentStage === "DONE");
  const visibleProjects =
    shelf === "archive"
      ? archivedProjects
      : shelf === "review"
        ? reviewProjects
        : activeProjects;

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setSubmitting(true);
    setErrorKey(null);
    try {
      const project = await createProject(name, description);
      setName("");
      setDescription("");
      setShowCreate(false);
      onShelfChange("active");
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
  const stageIndex = selectedProject
    ? STAGE_ORDER.indexOf(selectedProject.currentStage)
    : 0;
  const progress =
    selectedProject?.currentStage === "DONE"
      ? 100
      : Math.round((stageIndex / (STAGE_ORDER.length - 1)) * 100);
  const deliveryFiles = collectDeliveryFiles(
    selectedProject?.artifacts.filter(
      (artifact) => artifact.approvalStatus === "APPROVED",
    ) ?? [],
  );
  const previewHtml = findPreviewHtml(deliveryFiles);
  const canDownload = deliveryFiles.some((file) => !file.path.startsWith("docs/"));

  const onDownload = async (): Promise<void> => {
    if (!selectedProject) {
      return;
    }
    setDownloading(true);
    setErrorKey(null);
    try {
      await downloadProjectDelivery(selectedProject.id);
    } catch (error) {
      setErrorKey(error instanceof Error ? error.message : "errors.internal");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <aside
      className={`pointer-events-auto flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-2xl border border-white/8 bg-[#0b0d10]/92 p-4 backdrop-blur-xl ${
        shelf === "active" ? "max-h-[min(78vh,42rem)]" : "h-[min(78vh,42rem)]"
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.25em] text-slate-500">
            {t("hud.projectShelf")}
          </p>
          <h2 className="text-sm font-bold text-white">{t("hud.projects")}</h2>
        </div>
        <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300">
          {projects.length}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/5 p-1">
        <button
          type="button"
          aria-pressed={shelf === "active"}
          className={`rounded-md px-1.5 py-1.5 text-[10px] font-medium sm:text-[11px] ${
            shelf === "active" ? "bg-white/10 text-white" : "text-slate-400"
          }`}
          onClick={() => onShelfChange("active")}
        >
          {t("hud.activeProjects")} ({activeProjects.length})
        </button>
        <button
          type="button"
          aria-pressed={shelf === "review"}
          className={`rounded-md px-1.5 py-1.5 text-[10px] font-medium sm:text-[11px] ${
            shelf === "review" ? "bg-amber-300/15 text-amber-100" : "text-slate-400"
          }`}
          onClick={() => onShelfChange("review")}
        >
          {t("hud.reviewProjects")} ({reviewProjects.length})
        </button>
        <button
          type="button"
          aria-pressed={shelf === "archive"}
          className={`rounded-md px-1.5 py-1.5 text-[10px] font-medium sm:text-[11px] ${
            shelf === "archive" ? "bg-white/10 text-white" : "text-slate-400"
          }`}
          onClick={() => onShelfChange("archive")}
        >
          {t("hud.archivedProjects")} ({archivedProjects.length})
        </button>
      </div>

      {visibleProjects.length === 0 ? (
        <p className="text-xs text-slate-400">
          {shelf === "archive"
            ? t("hud.noArchivedProjects")
            : shelf === "review"
              ? t("hud.noReviewProjects")
              : t("hud.noProjects")}
        </p>
      ) : (
        <ul
          className={`flex min-h-0 flex-col gap-1.5 overflow-y-auto overscroll-contain pr-0.5 ${
            shelf === "active" ? "max-h-44 shrink-0" : "flex-1"
          }`}
        >
          {visibleProjects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                className={`w-full rounded-lg px-2.5 py-2.5 text-left ${
                  selectedProject?.id === project.id
                    ? shelf === "review"
                      ? "border border-amber-300/30 bg-amber-400/10 text-white"
                      : "border border-sky-300/25 bg-sky-400/10 text-white"
                    : "border border-white/8 bg-white/[0.03] text-slate-300 hover:bg-white/5"
                }`}
                onClick={() => onSelectProject(project.id)}
              >
                <span className="block text-xs font-medium">{project.name}</span>
                <span className="mt-0.5 block text-[10px] text-slate-400">
                  {t(`stages.${project.currentStage}`)}
                  {project.pendingApprovalCount > 0
                    ? ` · ${t("approval.projectBadge", {
                        count: project.pendingApprovalCount,
                      })}`
                    : null}
                  {" · "}
                  {formatDateTime(project.updatedAt, locale, browserTimeZone())}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selectedProject ? (
        <div className="rounded-xl border border-white/8 bg-white/[0.03] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="text-slate-400">{t("hud.missionProgress")}</span>
            <span className="font-semibold text-sky-200">{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-sky-300 transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-slate-500">
            {t("hud.tasksCompleted", { completed: completedTasks, total: totalTasks })}
            {selectedProject.pendingApprovalCount > 0
              ? ` · ${t("approval.pendingCount", {
                  count: selectedProject.pendingApprovalCount,
                })}`
              : null}
          </p>
        </div>
      ) : null}

      {shelf === "active" ? (
        <button
          type="button"
          className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/8"
          onClick={() => setShowCreate((current) => !current)}
        >
          {showCreate ? t("hud.cancel") : t("hud.newProject")}
        </button>
      ) : null}

      {shelf === "active" && showCreate ? (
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
            className="rounded-lg bg-sky-300 px-3 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            {t("hud.submitProject")}
          </button>
          {errorKey ? <p className="text-xs text-orange-300">{t(errorKey)}</p> : null}
        </form>
      ) : null}

      {selectedProject && (canDownload || previewHtml) ? (
        <div className="flex flex-col gap-2">
          {previewHtml ? (
            <a
              href={projectPreviewUrl(selectedProject.id)}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-center text-xs font-semibold text-slate-100 transition hover:bg-white/8"
            >
              {t("hud.openPreview")}
            </a>
          ) : null}
          {canDownload ? (
            <button
              type="button"
              disabled={downloading}
              className="rounded-lg bg-sky-300 px-3 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              onClick={() => void onDownload()}
            >
              {t("hud.downloadDelivery")}
            </button>
          ) : null}
          {errorKey && !(shelf === "active" && showCreate) ? (
            <p className="text-xs text-orange-300">{t(errorKey)}</p>
          ) : null}
        </div>
      ) : null}

      <div
        className={`min-h-0 overflow-y-auto overscroll-contain ${
          shelf === "active" ? "flex-1" : "max-h-48 shrink-0"
        }`}
      >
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
                    {tasks.map((task) => {
                      const dutyKey =
                        task.status === "DONE"
                          ? null
                          : selectedProject &&
                              isDeveloperFixingBugs(task.assigneeRole, selectedProject)
                            ? task.status === "IN_PROGRESS"
                              ? "hud.fixingBug"
                              : "hud.waitingBugfix"
                            : (task.assigneeRole === "FRONTEND_DEVELOPER" ||
                                  task.assigneeRole === "BACKEND_DEVELOPER") &&
                                task.status === "IN_PROGRESS"
                              ? "hud.building"
                              : null;
                      return (
                      <li
                        key={task.id}
                        className="rounded-lg border border-white/5 bg-white/[0.04] px-2.5 py-2"
                      >
                        <p className="text-xs text-white">{task.title}</p>
                        <p className="text-[10px] text-slate-400">
                          {t(`roles.${task.assigneeRole}`)} · {t(`taskStatus.${task.status}`)}
                          {dutyKey ? (
                            <span
                              className={`ml-1 rounded px-1 py-px font-semibold ${
                                dutyKey === "hud.building"
                                  ? "bg-sky-400/15 text-sky-200"
                                  : "bg-red-400/15 text-red-300"
                              }`}
                            >
                              {t(dutyKey)}
                            </span>
                          ) : null}
                        </p>
                      </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        <h3 className="mb-2 mt-4 text-sm font-semibold text-white">{t("hud.storedArtifacts")}</h3>
        {!selectedProject || selectedProject.artifacts.length === 0 ? (
          <p className="text-xs text-slate-400">{t("hud.noArtifact")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {selectedProject.artifacts.map((artifact) => (
              <li
                key={artifact.id}
                className="rounded-lg border border-white/5 bg-white/[0.04] px-2.5 py-2"
              >
                <p className="text-xs text-white">{t(`artifactTypes.${artifact.type}`)}</p>
                <p className="text-[9px] uppercase tracking-wide text-slate-500">
                  {artifact.approvalStatus
                    ? t(`approval.status.${artifact.approvalStatus}`)
                    : t("approval.status.LEGACY")}
                </p>
                <p className="line-clamp-3 text-[10px] text-slate-400">{artifact.content}</p>
              </li>
            ))}
          </ul>
        )}

        <h3 className="mb-2 mt-4 text-sm font-semibold text-white">
          {t("approval.history")}
        </h3>
        {!selectedProject || selectedProject.approvals.length === 0 ? (
          <p className="text-xs text-slate-400">{t("approval.noHistory")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {[...selectedProject.approvals].reverse().map((approval) => (
              <li
                key={approval.id}
                className="rounded-lg border border-white/5 bg-white/[0.04] px-2.5 py-2"
              >
                <p className="text-[10px] text-slate-300">
                  {t(`roles.${approval.role}`)} ·{" "}
                  {t(`approval.status.${approval.status}`)}
                </p>
                {approval.feedback ? (
                  <p className="mt-1 line-clamp-2 text-[10px] text-orange-200/80">
                    {approval.feedback}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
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
