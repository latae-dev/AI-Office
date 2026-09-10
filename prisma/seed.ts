import {
  AgentRole,
  AgentRunStatus,
  AgentStatus,
  ApprovalStatus,
  ArtifactType,
  PrismaClient,
  TaskStatus,
  WorkflowStage,
} from "@prisma/client";
import { artifactTypeForRole } from "@/domain/workflow";
import { generateMockCompletion } from "@/services/mock-llm";

const prisma = new PrismaClient();

const agents: Array<{
  name: string;
  role: AgentRole;
  deskX: number;
  deskY: number;
  deskZ: number;
}> = [
  { name: "Nova", role: AgentRole.PRODUCT_MANAGER, deskX: -6, deskY: 0, deskZ: -4 },
  { name: "Lumen", role: AgentRole.UX_UI_DESIGNER, deskX: 6, deskY: 0, deskZ: -4 },
  { name: "Atlas", role: AgentRole.ARCHITECT, deskX: 0, deskY: 0, deskZ: -1.5 },
  { name: "Pixel", role: AgentRole.FRONTEND_DEVELOPER, deskX: -6, deskY: 0, deskZ: 2.5 },
  { name: "Nexus", role: AgentRole.BACKEND_DEVELOPER, deskX: 6, deskY: 0, deskZ: 2.5 },
  { name: "Quest", role: AgentRole.QA_TESTER, deskX: 0, deskY: 0, deskZ: 5 },
];

const COMPLETED_WORK: Array<{
  role: AgentRole;
  stage: WorkflowStage;
  titleSuffix: string;
}> = [
  { role: AgentRole.PRODUCT_MANAGER, stage: WorkflowStage.INTAKE, titleSuffix: "Product spec" },
  { role: AgentRole.UX_UI_DESIGNER, stage: WorkflowStage.DESIGN, titleSuffix: "UI spec" },
  { role: AgentRole.ARCHITECT, stage: WorkflowStage.ARCHITECTURE, titleSuffix: "Architecture" },
  {
    role: AgentRole.FRONTEND_DEVELOPER,
    stage: WorkflowStage.DEVELOPMENT,
    titleSuffix: "Frontend",
  },
  {
    role: AgentRole.BACKEND_DEVELOPER,
    stage: WorkflowStage.DEVELOPMENT,
    titleSuffix: "Backend",
  },
  { role: AgentRole.QA_TESTER, stage: WorkflowStage.QA, titleSuffix: "QA" },
];

async function main(): Promise<void> {
  for (const agent of agents) {
    await prisma.agent.upsert({
      where: { role: agent.role },
      update: {
        name: agent.name,
        deskX: agent.deskX,
        deskY: agent.deskY,
        deskZ: agent.deskZ,
        status: AgentStatus.IDLE,
        currentTaskId: null,
      },
      create: agent,
    });
  }

  const savedAgents = await prisma.agent.findMany();
  const agentByRole = new Map(savedAgents.map((agent) => [agent.role, agent]));

  await seedCompletedProject(agentByRole, {
    name: "Mock Table Booking",
    description:
      "Guest table booking with a confirmation screen, booking list, and a validated booking API.",
  });

  await seedActiveProject(agentByRole, {
    name: "Staff Leave Request",
    description:
      "Internal leave request form for employees, with manager review status and a simple request list.",
  });

  await seedPendingApprovalProject(agentByRole, {
    name: "Customer Feedback Portal",
    description: "A feedback portal whose product specification is waiting for operator review.",
  });

  await seedChangesRequestedProject(agentByRole, {
    name: "Inventory Dashboard Revision",
    description: "A product specification was returned with concrete revision feedback.",
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "Design Review Cafe Menu",
    description: "Approved product spec is waiting for UX review.",
    completedRoles: [AgentRole.PRODUCT_MANAGER],
    pendingRole: AgentRole.UX_UI_DESIGNER,
    currentStage: WorkflowStage.DESIGN,
    pendingStage: WorkflowStage.DESIGN,
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "Architecture Review Inventory API",
    description: "Approved spec and UI are waiting for architecture review.",
    completedRoles: [AgentRole.PRODUCT_MANAGER, AgentRole.UX_UI_DESIGNER],
    pendingRole: AgentRole.ARCHITECT,
    currentStage: WorkflowStage.ARCHITECTURE,
    pendingStage: WorkflowStage.ARCHITECTURE,
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "Frontend Review Booking Form",
    description: "Backend is already approved. Frontend deliverable is waiting for review.",
    completedRoles: [
      AgentRole.PRODUCT_MANAGER,
      AgentRole.UX_UI_DESIGNER,
      AgentRole.ARCHITECT,
      AgentRole.BACKEND_DEVELOPER,
    ],
    pendingRole: AgentRole.FRONTEND_DEVELOPER,
    currentStage: WorkflowStage.DEVELOPMENT,
    pendingStage: WorkflowStage.DEVELOPMENT,
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "Backend Review Booking API",
    description: "Frontend is already approved. Backend deliverable is waiting for review.",
    completedRoles: [
      AgentRole.PRODUCT_MANAGER,
      AgentRole.UX_UI_DESIGNER,
      AgentRole.ARCHITECT,
      AgentRole.FRONTEND_DEVELOPER,
    ],
    pendingRole: AgentRole.BACKEND_DEVELOPER,
    currentStage: WorkflowStage.DEVELOPMENT,
    pendingStage: WorkflowStage.DEVELOPMENT,
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "QA Review Pass Candidate",
    description: "Approved frontend and backend are waiting for a passing QA report review.",
    completedRoles: [
      AgentRole.PRODUCT_MANAGER,
      AgentRole.UX_UI_DESIGNER,
      AgentRole.ARCHITECT,
      AgentRole.FRONTEND_DEVELOPER,
      AgentRole.BACKEND_DEVELOPER,
    ],
    pendingRole: AgentRole.QA_TESTER,
    currentStage: WorkflowStage.QA,
    pendingStage: WorkflowStage.QA,
    qaReportCount: 1,
  });

  await seedPendingAfterApprovedSteps(agentByRole, {
    name: "QA Review Fail Candidate",
    description: "Approved delivery is waiting for operator review of a failing QA report.",
    completedRoles: [
      AgentRole.PRODUCT_MANAGER,
      AgentRole.UX_UI_DESIGNER,
      AgentRole.ARCHITECT,
      AgentRole.FRONTEND_DEVELOPER,
      AgentRole.BACKEND_DEVELOPER,
    ],
    pendingRole: AgentRole.QA_TESTER,
    currentStage: WorkflowStage.QA,
    pendingStage: WorkflowStage.QA,
    qaFail: true,
    reworkRoles: [AgentRole.FRONTEND_DEVELOPER],
  });

  await seedReworkProject(agentByRole, {
    name: "ส่งบั๊กให้ Frontend",
    description: "QA found a UI confirmation bug. Only Pixel needs to rework the frontend.",
    reworkRoles: [AgentRole.FRONTEND_DEVELOPER],
  });

  await seedReworkProject(agentByRole, {
    name: "ส่งบั๊กให้ Backend",
    description: "QA found an API validation bug. Only Nexus needs to rework the backend.",
    reworkRoles: [AgentRole.BACKEND_DEVELOPER],
  });

  await seedReworkProject(agentByRole, {
    name: "ส่งบั๊กให้ Frontend และ Backend",
    description: "QA found defects in both the booking form and the booking API.",
    reworkRoles: [AgentRole.FRONTEND_DEVELOPER, AgentRole.BACKEND_DEVELOPER],
  });

  await prisma.agent.updateMany({
    data: {
      status: AgentStatus.IDLE,
      currentTaskId: null,
    },
  });
}

async function seedCompletedProject(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: { name: string; description: string },
): Promise<void> {
  const existing = await prisma.project.findFirst({ where: { name: input.name } });
  if (existing) {
    return;
  }

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: WorkflowStage.DONE,
    },
  });

  for (const step of COMPLETED_WORK) {
    const agent = agentByRole.get(step.role);
    if (!agent) {
      throw new Error(`Missing seeded agent for ${step.role}`);
    }

    const title = `${input.name} - ${step.titleSuffix}`;
    const task = await prisma.task.create({
      data: {
        projectId: project.id,
        title,
        description: input.description,
        stage: step.stage,
        status: TaskStatus.DONE,
        assigneeRole: step.role,
        assigneeId: agent.id,
        version: 1,
      },
    });

    const artifactType: ArtifactType = artifactTypeForRole(step.role);
    const artifact = await prisma.artifact.create({
      data: {
        projectId: project.id,
        taskId: task.id,
        agentId: agent.id,
        type: artifactType,
        title,
        content: generateMockCompletion(step.role, input.name, { qaReportCount: 1 }),
      },
    });
    await prisma.approvalRequest.create({
      data: {
        projectId: project.id,
        taskId: task.id,
        artifactId: artifact.id,
        role: step.role,
        stage: step.stage,
        status: ApprovalStatus.APPROVED,
        version: 1,
        decidedAt: artifact.createdAt,
      },
    });

    const finishedAt = new Date();
    await prisma.agentRun.create({
      data: {
        projectId: project.id,
        agentId: agent.id,
        taskId: task.id,
        status: AgentRunStatus.SUCCEEDED,
        startedAt: new Date(finishedAt.getTime() - 4000),
        finishedAt,
      },
    });
  }
}

async function seedReworkProject(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: {
    name: string;
    description: string;
    reworkRoles: Array<typeof AgentRole.FRONTEND_DEVELOPER | typeof AgentRole.BACKEND_DEVELOPER>;
  },
): Promise<void> {
  await prisma.project.deleteMany({ where: { name: input.name } });

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: WorkflowStage.DEVELOPMENT,
    },
  });

  for (const step of COMPLETED_WORK) {
    const agent = agentByRole.get(step.role);
    if (!agent) {
      throw new Error(`Missing seeded agent for ${step.role}`);
    }

    const title = `${input.name} - ${step.titleSuffix}`;
    const task = await prisma.task.create({
      data: {
        projectId: project.id,
        title,
        description: input.description,
        stage: step.stage,
        status: TaskStatus.DONE,
        assigneeRole: step.role,
        assigneeId: agent.id,
        version: 1,
      },
    });

    const artifact = await prisma.artifact.create({
      data: {
        projectId: project.id,
        taskId: task.id,
        agentId: agent.id,
        type: artifactTypeForRole(step.role),
        title,
        content:
          step.role === AgentRole.QA_TESTER
            ? failQaReport(input.name, input.reworkRoles)
            : generateMockCompletion(step.role, input.name, { qaReportCount: 0 }),
      },
    });
    await prisma.approvalRequest.create({
      data: {
        projectId: project.id,
        taskId: task.id,
        artifactId: artifact.id,
        role: step.role,
        stage: step.stage,
        status: ApprovalStatus.APPROVED,
        version: 1,
        decidedAt: artifact.createdAt,
      },
    });

    const finishedAt = new Date();
    await prisma.agentRun.create({
      data: {
        projectId: project.id,
        agentId: agent.id,
        taskId: task.id,
        status: AgentRunStatus.SUCCEEDED,
        startedAt: new Date(finishedAt.getTime() - 4000),
        finishedAt,
      },
    });
  }

  for (const role of input.reworkRoles) {
    await prisma.task.create({
      data: {
        projectId: project.id,
        title: `${input.name} - Fix ${role === AgentRole.FRONTEND_DEVELOPER ? "frontend" : "backend"}`,
        description: failQaReport(input.name, input.reworkRoles),
        stage: WorkflowStage.DEVELOPMENT,
        status: TaskStatus.TODO,
        assigneeRole: role,
      },
    });
  }
}

function failQaReport(
  projectName: string,
  reworkRoles: Array<typeof AgentRole.FRONTEND_DEVELOPER | typeof AgentRole.BACKEND_DEVELOPER>,
): string {
  return `# [MOCK] QA Report: ${projectName}

## Checks
- FILE blocks are present
- Defects found in the named areas

## Result
Work is returned to development.

VERDICT: FAIL
REWORK: ${reworkRoles.join(", ")}
`;
}

async function seedActiveProject(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: { name: string; description: string },
): Promise<void> {
  const existing = await prisma.project.findFirst({ where: { name: input.name } });
  if (existing) {
    return;
  }

  const productManager = agentByRole.get(AgentRole.PRODUCT_MANAGER);
  if (!productManager) {
    throw new Error("Missing seeded product manager");
  }

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: WorkflowStage.INTAKE,
    },
  });

  await prisma.task.create({
    data: {
      projectId: project.id,
      title: `${input.name} - Product spec`,
      description: input.description,
      stage: WorkflowStage.INTAKE,
      status: TaskStatus.TODO,
      assigneeRole: AgentRole.PRODUCT_MANAGER,
    },
  });
}

async function seedPendingApprovalProject(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: { name: string; description: string },
): Promise<void> {
  const existing = await prisma.project.findFirst({ where: { name: input.name } });
  if (existing) {
    return;
  }
  const agent = agentByRole.get(AgentRole.PRODUCT_MANAGER);
  if (!agent) {
    throw new Error("Missing seeded product manager");
  }
  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: WorkflowStage.SPECIFICATION,
    },
  });
  const task = await prisma.task.create({
    data: {
      projectId: project.id,
      title: `${input.name} - Product spec`,
      description: input.description,
      stage: WorkflowStage.INTAKE,
      status: TaskStatus.REVIEW_PENDING,
      assigneeRole: AgentRole.PRODUCT_MANAGER,
      assigneeId: agent.id,
      version: 1,
    },
  });
  const artifact = await prisma.artifact.create({
    data: {
      projectId: project.id,
      taskId: task.id,
      agentId: agent.id,
      type: ArtifactType.SPEC,
      title: task.title,
      content: generateMockCompletion(AgentRole.PRODUCT_MANAGER, input.name, {
        qaReportCount: 0,
      }),
    },
  });
  await prisma.approvalRequest.create({
    data: {
      projectId: project.id,
      taskId: task.id,
      artifactId: artifact.id,
      role: AgentRole.PRODUCT_MANAGER,
      stage: WorkflowStage.SPECIFICATION,
    },
  });
}

async function seedPendingAfterApprovedSteps(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: {
    name: string;
    description: string;
    completedRoles: AgentRole[];
    pendingRole: AgentRole;
    currentStage: WorkflowStage;
    pendingStage: WorkflowStage;
    qaReportCount?: number;
    qaFail?: boolean;
    reworkRoles?: Array<typeof AgentRole.FRONTEND_DEVELOPER | typeof AgentRole.BACKEND_DEVELOPER>;
  },
): Promise<void> {
  await prisma.project.deleteMany({ where: { name: input.name } });

  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: input.currentStage,
    },
  });

  for (const role of input.completedRoles) {
    const step = COMPLETED_WORK.find((item) => item.role === role);
    const agent = agentByRole.get(role);
    if (!step || !agent) {
      throw new Error(`Missing completed seed step for ${role}`);
    }
    await createCompletedWork(project.id, agent, step, input.name, input.description, {
      qaReportCount: input.qaReportCount ?? 0,
    });
  }

  const pendingStep = COMPLETED_WORK.find((item) => item.role === input.pendingRole);
  const pendingAgent = agentByRole.get(input.pendingRole);
  if (!pendingStep || !pendingAgent) {
    throw new Error(`Missing pending seed step for ${input.pendingRole}`);
  }

  const title = `${input.name} - ${pendingStep.titleSuffix}`;
  const task = await prisma.task.create({
    data: {
      projectId: project.id,
      title,
      description: input.description,
      stage: pendingStep.stage,
      status: TaskStatus.REVIEW_PENDING,
      assigneeRole: input.pendingRole,
      assigneeId: pendingAgent.id,
      version: 1,
    },
  });
  const artifact = await prisma.artifact.create({
    data: {
      projectId: project.id,
      taskId: task.id,
      agentId: pendingAgent.id,
      type: artifactTypeForRole(input.pendingRole),
      title,
      content: input.qaFail
        ? failQaReport(input.name, input.reworkRoles ?? [AgentRole.FRONTEND_DEVELOPER])
        : generateMockCompletion(input.pendingRole, input.name, {
            qaReportCount: input.qaReportCount ?? 0,
          }),
    },
  });
  await prisma.approvalRequest.create({
    data: {
      projectId: project.id,
      taskId: task.id,
      artifactId: artifact.id,
      role: input.pendingRole,
      stage: input.pendingStage,
    },
  });
}

async function createCompletedWork(
  projectId: string,
  agent: { id: string; role: AgentRole },
  step: { role: AgentRole; stage: WorkflowStage; titleSuffix: string },
  projectName: string,
  description: string,
  options: { qaReportCount: number },
): Promise<void> {
  const title = `${projectName} - ${step.titleSuffix}`;
  const task = await prisma.task.create({
    data: {
      projectId,
      title,
      description,
      stage: step.stage,
      status: TaskStatus.DONE,
      assigneeRole: step.role,
      assigneeId: agent.id,
      version: 1,
    },
  });
  const artifact = await prisma.artifact.create({
    data: {
      projectId,
      taskId: task.id,
      agentId: agent.id,
      type: artifactTypeForRole(step.role),
      title,
      content: generateMockCompletion(step.role, projectName, options),
    },
  });
  await prisma.approvalRequest.create({
    data: {
      projectId,
      taskId: task.id,
      artifactId: artifact.id,
      role: step.role,
      stage: step.stage,
      status: ApprovalStatus.APPROVED,
      version: 1,
      decidedAt: artifact.createdAt,
    },
  });
}

async function seedChangesRequestedProject(
  agentByRole: Map<AgentRole, { id: string; role: AgentRole }>,
  input: { name: string; description: string },
): Promise<void> {
  const existing = await prisma.project.findFirst({ where: { name: input.name } });
  if (existing) {
    return;
  }
  const agent = agentByRole.get(AgentRole.PRODUCT_MANAGER);
  if (!agent) {
    throw new Error("Missing seeded product manager");
  }
  const feedback = "Clarify measurable success criteria and the out-of-scope inventory actions.";
  const project = await prisma.project.create({
    data: {
      name: input.name,
      description: input.description,
      currentStage: WorkflowStage.SPECIFICATION,
    },
  });
  const rejectedTask = await prisma.task.create({
    data: {
      projectId: project.id,
      title: `${input.name} - Product spec`,
      description: input.description,
      stage: WorkflowStage.INTAKE,
      status: TaskStatus.CHANGES_REQUESTED,
      assigneeRole: AgentRole.PRODUCT_MANAGER,
      assigneeId: agent.id,
      version: 2,
    },
  });
  const artifact = await prisma.artifact.create({
    data: {
      projectId: project.id,
      taskId: rejectedTask.id,
      agentId: agent.id,
      type: ArtifactType.SPEC,
      title: rejectedTask.title,
      content: generateMockCompletion(AgentRole.PRODUCT_MANAGER, input.name, {
        qaReportCount: 0,
      }),
    },
  });
  const decidedAt = new Date();
  await prisma.approvalRequest.create({
    data: {
      projectId: project.id,
      taskId: rejectedTask.id,
      artifactId: artifact.id,
      role: AgentRole.PRODUCT_MANAGER,
      stage: WorkflowStage.SPECIFICATION,
      status: ApprovalStatus.CHANGES_REQUESTED,
      feedback,
      version: 1,
      decidedAt,
    },
  });
  await prisma.task.create({
    data: {
      projectId: project.id,
      title: `${input.name} - Revise product spec`,
      description: `Review feedback:\n${feedback}`,
      stage: WorkflowStage.SPECIFICATION,
      assigneeRole: AgentRole.PRODUCT_MANAGER,
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Seed failed");
    await prisma.$disconnect();
    throw error;
  });
