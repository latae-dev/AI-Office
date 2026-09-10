import type {
  AgentDto,
  AgentHandoff,
  AgentRole,
  AgentRunDto,
  ApprovalRequestDto,
  ArtifactType,
  OfficeSnapshotDto,
  TaskStatus,
  WorkflowStage,
} from "@/types/office";

export type SceneEventKind = "HANDOFF" | "REWORK" | "ARCHIVE";

export interface CompletionSceneTarget {
  kind: SceneEventKind;
  toRole: AgentRole | null;
}

export function completionSceneTargets(
  role: AgentRole,
  currentStage: WorkflowStage,
  isLatestDevelopmentCompletion: boolean,
  reworkRoles: AgentRole[] = [],
): CompletionSceneTarget[] {
  switch (role) {
    case "PRODUCT_MANAGER":
      return [{ kind: "HANDOFF", toRole: "UX_UI_DESIGNER" }];
    case "UX_UI_DESIGNER":
      return [{ kind: "HANDOFF", toRole: "ARCHITECT" }];
    case "ARCHITECT":
      return [
        { kind: "HANDOFF", toRole: "FRONTEND_DEVELOPER" },
        { kind: "HANDOFF", toRole: "BACKEND_DEVELOPER" },
      ];
    case "FRONTEND_DEVELOPER":
    case "BACKEND_DEVELOPER":
      return currentStage === "QA" && isLatestDevelopmentCompletion
        ? [{ kind: "HANDOFF", toRole: "QA_TESTER" }]
        : [];
    case "QA_TESTER":
      if (currentStage === "DEVELOPMENT") {
        const targets =
          reworkRoles.length > 0
            ? reworkRoles.filter(
                (item): item is "FRONTEND_DEVELOPER" | "BACKEND_DEVELOPER" =>
                  item === "FRONTEND_DEVELOPER" || item === "BACKEND_DEVELOPER",
              )
            : (["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"] as const);
        return targets.map((toRole) => ({ kind: "REWORK" as const, toRole }));
      }
      if (currentStage === "DONE") {
        return [{ kind: "ARCHIVE", toRole: null }];
      }
      return [];
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}

export function openDeveloperRoles(
  tasks: Array<{ assigneeRole: AgentRole; status: TaskStatus }>,
): AgentRole[] {
  const roles: AgentRole[] = [];
  for (const task of tasks) {
    if (
      (task.assigneeRole !== "FRONTEND_DEVELOPER" &&
        task.assigneeRole !== "BACKEND_DEVELOPER") ||
      !isActiveTaskStatus(task.status)
    ) {
      continue;
    }
    if (!roles.includes(task.assigneeRole)) {
      roles.push(task.assigneeRole);
    }
  }
  return roles;
}

export function developmentQaSenders(
  role: AgentRole,
  currentStage: WorkflowStage,
  isLatestDevelopmentCompletion: boolean,
): AgentRole[] {
  if (
    currentStage !== "QA" ||
    !isLatestDevelopmentCompletion ||
    (role !== "FRONTEND_DEVELOPER" && role !== "BACKEND_DEVELOPER")
  ) {
    return [];
  }
  return ["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"];
}

export function sameOriginDeliveries<
  T extends { fromAgentId: string; toAgentId: string | null; kind: SceneEventKind },
>(handoffs: T[]): T[] {
  const first = handoffs[0];
  if (!first) {
    return [];
  }

  const batch = [first];
  if (first.kind === "ARCHIVE" || first.toAgentId === null) {
    return batch;
  }

  for (const item of handoffs.slice(1)) {
    if (item.fromAgentId !== first.fromAgentId) {
      break;
    }
    if (item.kind !== first.kind || item.toAgentId === null) {
      break;
    }
    batch.push(item);
  }

  return batch;
}

export function concurrentDeliveryGroups<
  T extends { fromAgentId: string; toAgentId: string | null; kind: SceneEventKind },
>(handoffs: T[]): T[][] {
  const activeOrigins = new Set<string>();
  const groups: T[][] = [];

  for (let index = 0; index < handoffs.length; index += 1) {
    const handoff = handoffs[index];
    if (!handoff || activeOrigins.has(handoff.fromAgentId)) {
      continue;
    }
    activeOrigins.add(handoff.fromAgentId);
    groups.push(sameOriginDeliveries(handoffs.slice(index)));
  }

  return groups;
}

export function handoffTargetsForCompletion(
  role: AgentRole,
  currentStage: WorkflowStage,
  isLatestDevelopmentCompletion: boolean,
  reworkRoles: AgentRole[] = [],
): AgentRole[] {
  return completionSceneTargets(role, currentStage, isLatestDevelopmentCompletion, reworkRoles)
    .map((target) => target.toRole)
    .filter((toRole): toRole is AgentRole => toRole !== null);
}

export function isReworkPhase(project: {
  currentStage: WorkflowStage;
  artifacts: Array<{ type: ArtifactType }>;
  tasks: Array<{ assigneeRole: AgentRole; status: TaskStatus }>;
}): boolean {
  if (project.currentStage !== "DEVELOPMENT") {
    return false;
  }

  const hasQaReport = project.artifacts.some((artifact) => artifact.type === "QA_REPORT");
  if (!hasQaReport) {
    return false;
  }

  return project.tasks.some(
    (task) =>
      (task.assigneeRole === "FRONTEND_DEVELOPER" ||
        task.assigneeRole === "BACKEND_DEVELOPER") &&
      isActiveTaskStatus(task.status),
  );
}

export function isDeveloperFixingBugs(
  role: AgentRole,
  project: {
    currentStage: WorkflowStage;
    artifacts: Array<{ type: ArtifactType }>;
    tasks: Array<{ assigneeRole: AgentRole; status: TaskStatus }>;
  } | null | undefined,
): boolean {
  if (!project) {
    return false;
  }
  if (role !== "FRONTEND_DEVELOPER" && role !== "BACKEND_DEVELOPER") {
    return false;
  }
  if (!isReworkPhase(project)) {
    return false;
  }
  return project.tasks.some(
    (task) => task.assigneeRole === role && isActiveTaskStatus(task.status),
  );
}

function isActiveTaskStatus(status: TaskStatus): boolean {
  return (
    status === "TODO" ||
    status === "IN_PROGRESS" ||
    status === "BLOCKED" ||
    status === "REVIEW_PENDING"
  );
}

export function createHandoffs(
  snapshot: Pick<OfficeSnapshotDto, "agents" | "projects">,
  runs: AgentRunDto[],
): AgentHandoff[] {
  return runs
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .flatMap((run) => {
      const fromAgent = snapshot.agents.find((agent) => agent.id === run.agentId);
      if (!fromAgent) {
        return [];
      }

      const project = snapshot.projects.find((item) => item.id === run.projectId);
      if (!project) {
        return [];
      }

      const isLatestDevelopment =
        latestDevelopmentRunId(runs, snapshot.agents, run.projectId) === run.id;
      const qaSenders = developmentQaSenders(
        fromAgent.role,
        project.currentStage,
        isLatestDevelopment,
      );
      if (qaSenders.length > 0) {
        const qaAgent = snapshot.agents.find((agent) => agent.role === "QA_TESTER");
        if (!qaAgent) {
          return [];
        }
        return qaSenders.flatMap((senderRole): AgentHandoff[] => {
          const sender = snapshot.agents.find((agent) => agent.role === senderRole);
          if (!sender) {
            return [];
          }
          return [
            {
              id: `${run.id}:${sender.id}:${qaAgent.id}`,
              kind: "HANDOFF",
              fromAgentId: sender.id,
              toAgentId: qaAgent.id,
            },
          ];
        });
      }

      const targets = completionSceneTargets(
        fromAgent.role,
        project.currentStage,
        isLatestDevelopment,
        project.openDeveloperRoles,
      );

      return targets.flatMap((target): AgentHandoff[] => {
        if (target.kind === "ARCHIVE") {
          return [
            {
              id: `${run.id}:archive`,
              kind: "ARCHIVE",
              fromAgentId: fromAgent.id,
              toAgentId: null,
            },
          ];
        }
        const toAgent = snapshot.agents.find((agent) => agent.role === target.toRole);
        if (!toAgent) {
          return [];
        }
        return [
          {
            id: `${run.id}:${toAgent.id}`,
            kind: target.kind,
            fromAgentId: fromAgent.id,
            toAgentId: toAgent.id,
          },
        ];
      });
    });
}

export function createApprovalHandoffs(
  snapshot: Pick<OfficeSnapshotDto, "agents" | "projects">,
  approvals: ApprovalRequestDto[],
): AgentHandoff[] {
  return approvals
    .filter((approval) => approval.status === "APPROVED")
    .sort((left, right) =>
      (left.decidedAt ?? left.updatedAt).localeCompare(
        right.decidedAt ?? right.updatedAt,
      ),
    )
    .flatMap((approval): AgentHandoff[] => {
      const project = snapshot.projects.find(
        (item) => item.id === approval.projectId,
      );
      const fromAgent = snapshot.agents.find(
        (agent) => agent.role === approval.role,
      );
      if (!project || !fromAgent) {
        return [];
      }

      if (
        (approval.role === "FRONTEND_DEVELOPER" ||
          approval.role === "BACKEND_DEVELOPER") &&
        project.currentStage === "QA"
      ) {
        const qaAgent = snapshot.agents.find(
          (agent) => agent.role === "QA_TESTER",
        );
        if (!qaAgent) {
          return [];
        }
        return (["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"] as const).flatMap(
          (role): AgentHandoff[] => {
            const sender = snapshot.agents.find((agent) => agent.role === role);
            return sender
              ? [
                  {
                    id: `${approval.id}:${sender.id}:${qaAgent.id}`,
                    kind: "HANDOFF",
                    fromAgentId: sender.id,
                    toAgentId: qaAgent.id,
                  },
                ]
              : [];
          },
        );
      }

      const targets = completionSceneTargets(
        approval.role,
        project.currentStage,
        true,
        project.openDeveloperRoles,
      );
      return targets.flatMap((target): AgentHandoff[] => {
        if (target.kind === "ARCHIVE") {
          return [
            {
              id: `${approval.id}:archive`,
              kind: "ARCHIVE",
              fromAgentId: fromAgent.id,
              toAgentId: null,
            },
          ];
        }
        const toAgent = snapshot.agents.find(
          (agent) => agent.role === target.toRole,
        );
        return toAgent
          ? [
              {
                id: `${approval.id}:${toAgent.id}`,
                kind: target.kind,
                fromAgentId: fromAgent.id,
                toAgentId: toAgent.id,
              },
            ]
          : [];
      });
    });
}

function latestDevelopmentRunId(
  runs: AgentRunDto[],
  agents: AgentDto[],
  projectId: string,
): string | undefined {
  return runs
    .filter((run) => run.projectId === projectId)
    .filter((run) => {
      const role = agents.find((agent) => agent.id === run.agentId)?.role;
      return role === "FRONTEND_DEVELOPER" || role === "BACKEND_DEVELOPER";
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0]?.id;
}
