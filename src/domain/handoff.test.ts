import assert from "node:assert/strict";
import test from "node:test";
import {
  completionSceneTargets,
  developmentQaSenders,
  handoffTargetsForCompletion,
  isDeveloperFixingBugs,
  isReworkPhase,
  sameOriginDeliveries,
} from "@/domain/handoff";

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
