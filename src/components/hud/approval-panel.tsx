"use client";

import { useMemo, useState, type ReactElement } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MAX_QA_REWORKS, parseQaVerdict } from "@/domain/qa-review";
import { browserTimeZone, formatDateTime } from "@/lib/datetime";
import { decideApproval } from "@/lib/client-api";
import type { ApprovalRequestDto, ProjectDetailDto } from "@/types/office";

interface ApprovalPanelProps {
  project: ProjectDetailDto;
}

export function ApprovalPanel({ project }: ApprovalPanelProps): ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  const pending = useMemo(
    () => project.approvals.filter((approval) => approval.status === "PENDING"),
    [project.approvals],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const selected =
    pending.find((approval) => approval.id === selectedId) ?? pending[0] ?? null;
  const artifact = selected
    ? project.artifacts.find((item) => item.id === selected.artifactId) ?? null
    : null;
  const qaVerdict =
    selected?.role === "QA_TESTER" && artifact
      ? parseQaVerdict(artifact.content)
      : null;
  const qaRoundCount = project.approvals.filter(
    (approval) => approval.role === "QA_TESTER",
  ).length;

  const selectApproval = (approval: ApprovalRequestDto): void => {
    setSelectedId(approval.id);
    setShowFeedback(false);
    setFeedback("");
    setErrorKey(null);
  };

  const submitDecision = async (
    action: "APPROVE" | "REQUEST_CHANGES",
  ): Promise<void> => {
    if (!selected) {
      return;
    }
    setSubmitting(true);
    setErrorKey(null);
    try {
      await decideApproval({
        approvalId: selected.id,
        action,
        expectedVersion: selected.version,
        feedback: action === "REQUEST_CHANGES" ? feedback : undefined,
      });
      setSelectedId(null);
      setShowFeedback(false);
      setFeedback("");
    } catch (error) {
      setErrorKey(error instanceof Error ? error.message : "errors.internal");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="pointer-events-auto flex max-h-[min(72vh,40rem)] w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-2xl border border-amber-300/20 bg-[#0b0d10]/95 p-4 shadow-[0_20px_70px_rgba(0,0,0,0.45)] backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-amber-300/75">
            {t("approval.queue")}
          </p>
          <h2 className="mt-1 text-sm font-bold text-white">
            {t("approval.pendingCount", { count: pending.length })}
          </h2>
        </div>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
          {t("approval.waiting")}
        </span>
      </div>

      {pending.length > 1 ? (
        <div className="flex gap-1 overflow-x-auto pb-1">
          {pending.map((approval, index) => (
            <button
              key={approval.id}
              type="button"
              aria-pressed={approval.id === selected?.id}
              className={`shrink-0 rounded-md border px-2 py-1 text-[10px] ${
                approval.id === selected?.id
                  ? "border-amber-300/35 bg-amber-300/10 text-amber-100"
                  : "border-white/8 text-slate-400"
              }`}
              onClick={() => selectApproval(approval)}
            >
              {t("approval.revisionLabel", {
                role: t(`roles.${approval.role}`),
                revision: index + 1,
              })}
            </button>
          ))}
        </div>
      ) : null}

      {selected && artifact ? (
        <>
          <dl className="grid grid-cols-2 gap-2 border-y border-white/8 py-2 text-[10px]">
            <div>
              <dt className="text-slate-500">{t("approval.stage")}</dt>
              <dd className="mt-0.5 text-slate-200">{t(`stages.${selected.stage}`)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{t("approval.submittedAt")}</dt>
              <dd className="mt-0.5 text-slate-200">
                {formatDateTime(selected.createdAt, locale, browserTimeZone())}
              </dd>
            </div>
          </dl>

          {qaVerdict ? (
            <>
              <p
                className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                  qaVerdict.passed
                    ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-200"
                    : "border-red-300/20 bg-red-300/10 text-red-200"
                }`}
              >
                {t(qaVerdict.passed ? "approval.qaPassed" : "approval.qaFailed")}
              </p>
              {!qaVerdict.passed && qaRoundCount >= MAX_QA_REWORKS ? (
                <p className="rounded-lg border border-orange-300/20 bg-orange-300/10 px-3 py-2 text-[10px] leading-4 text-orange-100">
                  {t("approval.qaReworkWarning", { count: qaRoundCount })}
                </p>
              ) : null}
            </>
          ) : null}

          <div className="min-h-0 flex-1 overflow-auto">
            <h3 className="text-xs font-semibold text-white">
              {t(`artifactTypes.${artifact.type}`)}
            </h3>
            <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-white/8 bg-black/40 p-3 text-[11px] leading-5 text-slate-200">
              {artifact.content}
            </pre>
          </div>

          {showFeedback ? (
            <div>
              <label className="text-[10px] font-medium text-slate-300" htmlFor="approval-feedback">
                {t("approval.feedbackLabel")}
              </label>
              <textarea
                id="approval-feedback"
                required
                maxLength={4000}
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                placeholder={t("approval.feedbackPlaceholder")}
                className="mt-1 min-h-20 w-full rounded-lg border border-white/10 bg-slate-950/80 p-2.5 text-xs text-white placeholder:text-slate-600"
              />
            </div>
          ) : null}

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              className="rounded-lg bg-emerald-300 px-3 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
              onClick={() => void submitDecision("APPROVE")}
            >
              {submitting
                ? t("approval.submitting")
                : t(
                    qaVerdict && !qaVerdict.passed
                      ? "approval.acceptQaFailure"
                      : "approval.approveAndContinue",
                  )}
            </button>
            <button
              type="button"
              disabled={submitting || (showFeedback && feedback.trim().length === 0)}
              className="rounded-lg border border-orange-300/25 bg-orange-300/10 px-3 py-2.5 text-xs font-semibold text-orange-100 disabled:opacity-50"
              onClick={() => {
                if (!showFeedback) {
                  setShowFeedback(true);
                  return;
                }
                void submitDecision("REQUEST_CHANGES");
              }}
            >
              {showFeedback ? t("approval.sendFeedback") : t("approval.requestChanges")}
            </button>
          </div>
          {showFeedback ? (
            <button
              type="button"
              className="text-[10px] text-slate-400"
              onClick={() => {
                setShowFeedback(false);
                setFeedback("");
              }}
            >
              {t("hud.cancel")}
            </button>
          ) : null}
          {errorKey ? (
            <p className="text-xs text-orange-300" role="alert">
              {t(errorKey)}
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-xs text-slate-400">{t("approval.nonePending")}</p>
      )}
    </aside>
  );
}
