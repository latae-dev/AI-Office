import type { AgentRole } from "@/types/office";

const OUTPUTS: Record<AgentRole, (projectName: string) => string> = {
  PRODUCT_MANAGER: (projectName) => `# [MOCK] Product Specification: ${projectName}

## Goal
Deliver a focused web product that solves the primary user problem with a clear, testable first release.

## User stories
- As a user, I can complete the main workflow with clear feedback.
- As an operator, I can review status and handle expected failures.

## Acceptance criteria
- Loading, empty, success, and error states are visible.
- External input is validated on the server.
- The main flow works on mobile and desktop.

## Out of scope
- Production deployment and third-party billing integrations.

## Success metrics
- Main-flow completion rate and task failure rate.`,

  UX_UI_DESIGNER: (projectName) => `# [MOCK] UX/UI Specification: ${projectName}

## Primary flow
Landing → primary action → confirmation → status review.

## Key screens
1. Overview dashboard
2. Primary task form
3. Detail and confirmation view

## Component states
- Skeleton while loading
- Guided empty state
- Inline validation errors
- Success confirmation with next action

## Accessibility
Keyboard navigation, visible focus, semantic labels, and sufficient contrast are required.`,

  ARCHITECT: (projectName) => `# [MOCK] Architecture: ${projectName}

## Structure
- Presentation: responsive React UI
- Application: typed use cases and workflow guards
- Data: repository layer with transactional mutations

## API
- Validate every request at the boundary
- Return a consistent data/error envelope
- Keep handlers thin and business logic in services

## Reliability
Use optimistic concurrency for claims, transactions for state transitions, and UTC timestamps for audit history.`,

  FRONTEND_DEVELOPER: (projectName) => `# [MOCK] Frontend Deliverable: ${projectName}

## Modules
- Responsive application shell
- Typed feature components
- Loading, empty, error, and success states

\`\`\`tsx
interface FeatureState {
  status: "idle" | "loading" | "success" | "error";
}

export function FeatureStatus({ status }: FeatureState) {
  return <output aria-live="polite">{status}</output>;
}
\`\`\`

The implementation is prepared as a reviewable artifact and has not been deployed.`,

  BACKEND_DEVELOPER: (projectName) => `# [MOCK] Backend Deliverable: ${projectName}

## Modules
- Request validation
- Application service
- Transactional repository
- Consistent error mapping

\`\`\`ts
export interface CreateCommand {
  readonly name: string;
}

export async function execute(command: CreateCommand): Promise<void> {
  if (!command.name.trim()) {
    throw new Error("INVALID_NAME");
  }
}
\`\`\`

All mutations must run transactionally and avoid exposing internal errors.`,

  QA_TESTER: (projectName) => `# [MOCK] QA Report: ${projectName}

## Test coverage
- Happy path for the primary workflow
- Empty, invalid, boundary, and duplicate input
- Mobile and desktop layouts
- Keyboard navigation and focus visibility
- Concurrent state changes and retry behavior

## Result
Artifact review completed in mock mode. No external service or deployed environment was tested.

## Recommendation
GO for local integration testing. Production approval requires real environment and security testing.`,
};

export function generateMockCompletion(role: AgentRole, projectName: string): string {
  return OUTPUTS[role](projectName.trim() || "Untitled project");
}
