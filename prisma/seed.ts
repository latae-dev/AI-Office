import {
  AgentRole,
  AgentRunStatus,
  AgentStatus,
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
    await prisma.artifact.create({
      data: {
        projectId: project.id,
        taskId: task.id,
        agentId: agent.id,
        type: artifactType,
        title,
        content: generateMockCompletion(step.role, input.name, { qaReportCount: 1 }),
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

    await prisma.artifact.create({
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

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Seed failed");
    await prisma.$disconnect();
    throw error;
  });
