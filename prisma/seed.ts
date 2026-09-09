import { AgentRole, PrismaClient } from "@prisma/client";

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

async function main(): Promise<void> {
  for (const agent of agents) {
    await prisma.agent.upsert({
      where: { role: agent.role },
      update: {
        name: agent.name,
        deskX: agent.deskX,
        deskY: agent.deskY,
        deskZ: agent.deskZ,
      },
      create: agent,
    });
  }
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
