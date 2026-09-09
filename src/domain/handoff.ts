import type {
  AgentDto,
  AgentHandoff,
  AgentRole,
  AgentRunDto,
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
      task.status === "DONE"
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
      task.status !== "DONE",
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
    (task) => task.assigneeRole === role && task.status !== "DONE",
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
