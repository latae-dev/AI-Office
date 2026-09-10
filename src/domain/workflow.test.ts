import assert from "node:assert/strict";
import test from "node:test";
import {
  canRoleWorkAtStage,
  hasClaimableWork,
  listClaimableWork,
  nextClaimableForRole,
  onApprovalGranted,
  revisionTaskForApproval,
  stageWhenAgentStarts,
} from "@/domain/workflow";

test("only the expected role can work at each sequential stage", () => {
  assert.equal(canRoleWorkAtStage("PRODUCT_MANAGER", "INTAKE"), true);
  assert.equal(canRoleWorkAtStage("UX_UI_DESIGNER", "INTAKE"), false);
  assert.equal(canRoleWorkAtStage("UX_UI_DESIGNER", "DESIGN"), true);
  assert.equal(canRoleWorkAtStage("ARCHITECT", "DESIGN"), false);
});

test("starting product work makes the specification stage visible", () => {
  assert.equal(stageWhenAgentStarts("PRODUCT_MANAGER", "INTAKE"), "SPECIFICATION");
  assert.equal(stageWhenAgentStarts("PRODUCT_MANAGER", "SPECIFICATION"), "SPECIFICATION");
});

test("approved architecture creates both development tasks", () => {
  const result = onApprovalGranted({
    role: "ARCHITECT",
    projectName: "Portal",
    development: { frontendApproved: false, backendApproved: false },
  });

  assert.equal(result.nextStage, "DEVELOPMENT");
  assert.deepEqual(
    result.createTasks.map((task) => task.assigneeRole),
    ["FRONTEND_DEVELOPER", "BACKEND_DEVELOPER"],
  );
});

test("development waits until both frontend and backend are approved", () => {
  const waiting = onApprovalGranted({
    role: "FRONTEND_DEVELOPER",
    projectName: "Portal",
    development: { frontendApproved: false, backendApproved: false },
  });
  assert.equal(waiting.nextStage, "DEVELOPMENT");
  assert.equal(waiting.createTasks.length, 0);

  const readyForQa = onApprovalGranted({
    role: "BACKEND_DEVELOPER",
    projectName: "Portal",
    development: { frontendApproved: true, backendApproved: false },
  });
  assert.equal(readyForQa.nextStage, "QA");
  assert.equal(readyForQa.createTasks[0]?.assigneeRole, "QA_TESTER");
});

test("approved passing QA closes the workflow", () => {
  const result = onApprovalGranted({
    role: "QA_TESTER",
    projectName: "Portal",
    development: { frontendApproved: true, backendApproved: true },
    qa: {
      passed: true,
      reworkRoles: [],
      errorLog: "",
    },
  });

  assert.equal(result.nextStage, "DONE");
  assert.equal(result.createTasks.length, 0);
});

test("approved QA failure returns work to the named developers", () => {
  const result = onApprovalGranted({
    role: "QA_TESTER",
    projectName: "Portal",
    development: { frontendApproved: true, backendApproved: true },
    qa: {
      passed: false,
      reworkRoles: ["FRONTEND_DEVELOPER"],
      errorLog: "Missing preview/index.html",
    },
  });

  assert.equal(result.nextStage, "DEVELOPMENT");
  assert.deepEqual(
    result.createTasks.map((task) => task.assigneeRole),
    ["FRONTEND_DEVELOPER"],
  );
  assert.match(result.createTasks[0]?.description ?? "", /preview\/index\.html/);
});

test("QA failure never closes the project automatically", () => {
  const result = onApprovalGranted({
    role: "QA_TESTER",
    projectName: "Portal",
    development: { frontendApproved: true, backendApproved: true },
    qa: {
      passed: false,
      reworkRoles: ["BACKEND_DEVELOPER"],
      errorLog: "Still failing",
    },
  });

  assert.equal(result.nextStage, "DEVELOPMENT");
  assert.equal(result.createTasks[0]?.assigneeRole, "BACKEND_DEVELOPER");
});

test("requested changes create a revision for the same role and stage", () => {
  const task = revisionTaskForApproval({
    role: "UX_UI_DESIGNER",
    stage: "DESIGN",
    projectName: "Portal",
    feedback: "Add an empty state.",
  });
  assert.equal(task.assigneeRole, "UX_UI_DESIGNER");
  assert.equal(task.stage, "DESIGN");
  assert.match(task.description, /Add an empty state/);
});

test("claimable work requires both stage access and an open task", () => {
  assert.equal(
    hasClaimableWork("FRONTEND_DEVELOPER", "DEVELOPMENT", [
      { assigneeRole: "FRONTEND_DEVELOPER", status: "DONE" },
      { assigneeRole: "BACKEND_DEVELOPER", status: "TODO" },
    ]),
    false,
  );
  assert.equal(
    hasClaimableWork("BACKEND_DEVELOPER", "DEVELOPMENT", [
      { assigneeRole: "BACKEND_DEVELOPER", status: "TODO" },
    ]),
    true,
  );
});

test("office-wide claimable work is FIFO across projects", () => {
  const items = listClaimableWork([
    {
      id: "newer",
      name: "Newer",
      currentStage: "INTAKE",
      tasks: [
        {
          id: "pm-new",
          assigneeRole: "PRODUCT_MANAGER",
          stage: "INTAKE",
          status: "TODO",
          createdAt: "2026-01-02T00:00:00.000Z",
        },
      ],
    },
    {
      id: "older",
      name: "Older",
      currentStage: "INTAKE",
      tasks: [
        {
          id: "pm-old",
          assigneeRole: "PRODUCT_MANAGER",
          stage: "INTAKE",
          status: "TODO",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    },
    {
      id: "design",
      name: "Designing",
      currentStage: "DESIGN",
      tasks: [
        {
          id: "ux",
          assigneeRole: "UX_UI_DESIGNER",
          stage: "DESIGN",
          status: "TODO",
          createdAt: "2026-01-01T12:00:00.000Z",
        },
        {
          id: "pm-wrong-stage",
          assigneeRole: "PRODUCT_MANAGER",
          stage: "INTAKE",
          status: "TODO",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    },
  ]);

  assert.deepEqual(
    items.map((item) => item.taskId),
    ["pm-old", "ux", "pm-new"],
  );
  assert.equal(nextClaimableForRole("PRODUCT_MANAGER", items)?.projectId, "older");
  assert.equal(nextClaimableForRole("UX_UI_DESIGNER", items)?.projectId, "design");
  assert.equal(nextClaimableForRole("ARCHITECT", items), null);
});
