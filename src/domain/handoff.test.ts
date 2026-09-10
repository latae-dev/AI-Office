import assert from "node:assert/strict";
import test from "node:test";
import {
  completionSceneTargets,
  concurrentDeliveryGroups,
  createApprovalHandoffs,
  createHandoffs,
  developmentQaSenders,
  handoffTargetsForCompletion,
  isDeveloperFixingBugs,
  isReworkPhase,
  openDeveloperRoles,
  sameOriginDeliveries,
} from "@/domain/handoff";
import type { AgentDto, AgentRole, ProjectSummaryDto } from "@/types/office";

test("sequential roles hand work to the correct next desk", () => {
  assert.deepEqual(
    handoffTargetsForCompletion("PRODUCT_MANAGER", "DESIGN", false),
    ["UX_UI_DESIGNER"],
  );
  assert.deepEqual(
    handoffTargetsForCompletion("UX_UI_DESIGNER", "ARCHITECTURE", false),
    ["ARCHITECT"],
  );
});

test("architect delivers work to both development desks", () => {
  assert.deepEqual(
    handoffTargetsForCompletion("ARCHITECT", "DEVELOPMENT", false),
    ["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"],
  );
});

test("approved deliverables trigger handoff after the decision", () => {
  const handoffs = createApprovalHandoffs(
    {
      agents: [
        mockAgent("nova", "PRODUCT_MANAGER"),
        mockAgent("lumen", "UX_UI_DESIGNER"),
      ],
      projects: [mockProject("project", "DESIGN")],
    },
    [
      {
        id: "approval",
        projectId: "project",
        taskId: "task",
        artifactId: "artifact",
        role: "PRODUCT_MANAGER",
        stage: "SPECIFICATION",
        status: "APPROVED",
        feedback: null,
        version: 1,
        decidedAt: "2026-01-01T00:00:05.000Z",
        createdAt: "2026-01-01T00:00:01.000Z",
        updatedAt: "2026-01-01T00:00:05.000Z",
      },
    ],
  );

  assert.deepEqual(
    handoffs.map((handoff) => `${handoff.fromAgentId}->${handoff.toAgentId}`),
    ["nova->lumen"],
  );
});

test("only the final development completion delivers to QA", () => {
  assert.deepEqual(
    handoffTargetsForCompletion("FRONTEND_DEVELOPER", "DEVELOPMENT", true),
    [],
  );
  assert.deepEqual(
    handoffTargetsForCompletion("BACKEND_DEVELOPER", "QA", false),
    [],
  );
  assert.deepEqual(
    handoffTargetsForCompletion("BACKEND_DEVELOPER", "QA", true),
    ["QA_TESTER"],
  );
});

test("both developers walk to QA when development is complete", () => {
  assert.deepEqual(developmentQaSenders("BACKEND_DEVELOPER", "QA", true), [
    "FRONTEND_DEVELOPER",
    "BACKEND_DEVELOPER",
  ]);
  assert.deepEqual(developmentQaSenders("FRONTEND_DEVELOPER", "QA", true), [
    "FRONTEND_DEVELOPER",
    "BACKEND_DEVELOPER",
  ]);
  assert.deepEqual(developmentQaSenders("BACKEND_DEVELOPER", "QA", false), []);
  assert.deepEqual(developmentQaSenders("BACKEND_DEVELOPER", "DEVELOPMENT", true), []);
});

test("QA completion archives the project", () => {
  assert.deepEqual(handoffTargetsForCompletion("QA_TESTER", "DONE", true), []);
  assert.deepEqual(completionSceneTargets("QA_TESTER", "DONE", true), [
    { kind: "ARCHIVE", toRole: null },
  ]);
});

test("QA failure delivers work back to both developers", () => {
  assert.deepEqual(handoffTargetsForCompletion("QA_TESTER", "DEVELOPMENT", true), [
    "FRONTEND_DEVELOPER",
    "BACKEND_DEVELOPER",
  ]);
  assert.equal(completionSceneTargets("QA_TESTER", "DEVELOPMENT", true)[0]?.kind, "REWORK");
});

test("QA rework walk only visits the named developer desks", () => {
  assert.deepEqual(
    handoffTargetsForCompletion("QA_TESTER", "DEVELOPMENT", true, ["FRONTEND_DEVELOPER"]),
    ["FRONTEND_DEVELOPER"],
  );
  assert.deepEqual(
    handoffTargetsForCompletion("QA_TESTER", "DEVELOPMENT", true, ["BACKEND_DEVELOPER"]),
    ["BACKEND_DEVELOPER"],
  );
});

test("same-origin deliveries keep QA walking to every rework desk", () => {
  const batch = sameOriginDeliveries([
    { id: "1", kind: "REWORK" as const, fromAgentId: "qa", toAgentId: "fe" },
    { id: "2", kind: "REWORK" as const, fromAgentId: "qa", toAgentId: "be" },
    { id: "3", kind: "HANDOFF" as const, fromAgentId: "other", toAgentId: "x" },
  ]);
  assert.deepEqual(
    batch.map((item) => item.toAgentId),
    ["fe", "be"],
  );
});

test("different agents can deliver concurrently while preserving each queue", () => {
  const groups = concurrentDeliveryGroups([
    { id: "a1", kind: "HANDOFF" as const, fromAgentId: "a", toAgentId: "x" },
    { id: "a2", kind: "HANDOFF" as const, fromAgentId: "a", toAgentId: "y" },
    { id: "b1", kind: "HANDOFF" as const, fromAgentId: "b", toAgentId: "z" },
    { id: "a3", kind: "HANDOFF" as const, fromAgentId: "a", toAgentId: "z" },
  ]);

  assert.deepEqual(
    groups.map((group) => group.map((handoff) => handoff.id)),
    [["a1", "a2"], ["b1"]],
  );
});

test("rework phase is only after a QA report with open developer tasks", () => {
  assert.equal(
    isReworkPhase({
      currentStage: "DEVELOPMENT",
      artifacts: [],
      tasks: [{ assigneeRole: "FRONTEND_DEVELOPER", status: "TODO" }],
    }),
    false,
  );
  assert.equal(
    isReworkPhase({
      currentStage: "DEVELOPMENT",
      artifacts: [{ type: "QA_REPORT" }],
      tasks: [{ assigneeRole: "FRONTEND_DEVELOPER", status: "TODO" }],
    }),
    true,
  );
  assert.equal(
    isReworkPhase({
      currentStage: "QA",
      artifacts: [{ type: "QA_REPORT" }],
      tasks: [{ assigneeRole: "QA_TESTER", status: "TODO" }],
    }),
    false,
  );
  assert.equal(
    isReworkPhase({
      currentStage: "DEVELOPMENT",
      artifacts: [{ type: "QA_REPORT" }],
      tasks: [
        {
          assigneeRole: "FRONTEND_DEVELOPER",
          status: "CHANGES_REQUESTED",
        },
      ],
    }),
    false,
  );
  assert.deepEqual(
    openDeveloperRoles([
      {
        assigneeRole: "FRONTEND_DEVELOPER",
        status: "CHANGES_REQUESTED",
      },
    ]),
    [],
  );
});

test("only frontend and backend with open rework tasks are fixing bugs", () => {
  const project = {
    currentStage: "DEVELOPMENT" as const,
    artifacts: [{ type: "QA_REPORT" as const }],
    tasks: [
      { assigneeRole: "FRONTEND_DEVELOPER" as const, status: "IN_PROGRESS" as const },
      { assigneeRole: "BACKEND_DEVELOPER" as const, status: "DONE" as const },
    ],
  };
  assert.equal(isDeveloperFixingBugs("FRONTEND_DEVELOPER", project), true);
  assert.equal(isDeveloperFixingBugs("BACKEND_DEVELOPER", project), false);
  assert.equal(isDeveloperFixingBugs("QA_TESTER", project), false);
  assert.equal(
    isDeveloperFixingBugs("FRONTEND_DEVELOPER", {
      currentStage: "DEVELOPMENT",
      artifacts: [],
      tasks: [{ assigneeRole: "FRONTEND_DEVELOPER", status: "IN_PROGRESS" }],
    }),
    false,
  );
});

test("development completion only walks to QA for the project that reached QA", () => {
  const agents = [
    mockAgent("pixel", "FRONTEND_DEVELOPER"),
    mockAgent("nexus", "BACKEND_DEVELOPER"),
    mockAgent("quest", "QA_TESTER"),
  ];
  const handoffs = createHandoffs(
    {
      agents,
      projects: [
        mockProject("alpha", "QA"),
        mockProject("beta", "DEVELOPMENT"),
      ],
    },
    [
      {
        id: "run-alpha",
        projectId: "alpha",
        agentId: "nexus",
        taskId: "t-alpha",
        status: "SUCCEEDED",
        errorMessage: null,
        startedAt: "2026-01-01T00:00:00.000Z",
        finishedAt: "2026-01-01T00:00:04.000Z",
        createdAt: "2026-01-01T00:00:04.000Z",
      },
      {
        id: "run-beta",
        projectId: "beta",
        agentId: "nexus",
        taskId: "t-beta",
        status: "SUCCEEDED",
        errorMessage: null,
        startedAt: "2026-01-01T00:00:01.000Z",
        finishedAt: "2026-01-01T00:00:05.000Z",
        createdAt: "2026-01-01T00:00:05.000Z",
      },
    ],
  );

  assert.deepEqual(
    handoffs.map((item) => `${item.fromAgentId}->${item.toAgentId}`),
    ["pixel->quest", "nexus->quest"],
  );
});

function mockAgent(id: string, role: AgentRole): AgentDto {
  return {
    id,
    name: id,
    role,
    status: "IDLE",
    deskX: 0,
    deskY: 0,
    deskZ: 0,
    currentTaskId: null,
    currentTaskTitle: null,
    currentProjectId: null,
    currentProjectName: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function mockProject(id: string, currentStage: ProjectSummaryDto["currentStage"]): ProjectSummaryDto {
  return {
    id,
    name: id,
    description: id,
    currentStage,
    openDeveloperRoles: [],
    pendingApprovalCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}
