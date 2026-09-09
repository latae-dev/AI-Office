import type { AgentRole } from "@/types/office";

const OUTPUTS: Record<Exclude<AgentRole, "QA_TESTER">, (projectName: string) => string> = {
  PRODUCT_MANAGER: (projectName) => `# [MOCK] Product Specification: ${projectName}

## Goal
Deliver a focused web product that solves the primary user problem with a clear, testable first release.

## User stories
- As a guest, I can view available tables and submit a booking.
- As a guest, I can see confirmation or validation errors.
- As an operator, I can review booking status.

## Features
1. Booking form (name, party size, date, time)
2. Booking list / confirmation state
3. Server-side validation for the booking API

## Acceptance criteria
- Loading, empty, success, and error states are visible.
- External input is validated on the server.
- The main flow works on mobile and desktop.

## Out of scope
- Production deployment and third-party billing integrations.

## Success metrics
- Main-flow completion rate and task failure rate.`,

  UX_UI_DESIGNER: (projectName) => `# [MOCK] UX/UI Specification: ${projectName}

## Page structure
1. Home / booking form
2. Confirmation
3. Bookings list

## Primary flow
Landing → choose table slot → submit booking → confirmation.

## Design tokens
- Color background: #0f1715
- Color accent: #7dd3c0
- Color text: #e8f1ed
- Radius: 12px
- Font: system-ui, sans-serif
- Space: 8 / 16 / 24

## Component states
- Skeleton while loading
- Guided empty state
- Inline validation errors
- Success confirmation with next action

## Accessibility
Keyboard navigation, visible focus, semantic labels, and sufficient contrast are required.`,

  ARCHITECT: (projectName) => `# [MOCK] Architecture: ${projectName}

## Structure
- Presentation: HTML preview plus typed frontend notes
- Application: thin route handlers and validation
- Data: bookings table

## Data model
- bookings: id, guest_name, party_size, date, time, status, created_at

## API CONTRACT
POST /api/bookings
GET /api/bookings

## Reliability
Validate every request, return a consistent error envelope, and store timestamps in UTC.`,

  FRONTEND_DEVELOPER: (projectName) => `# [MOCK] Frontend Deliverable: ${projectName}

Implements the UI spec and calls the architecture API contract.

### FILE: preview/index.html
\`\`\`html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${projectName}</title>
    <style>
      body { margin: 0; font-family: system-ui, sans-serif; background: #0f1715; color: #e8f1ed; }
      main { max-width: 32rem; margin: 2rem auto; padding: 1.5rem; }
      button, input { border-radius: 12px; padding: 0.6rem 0.8rem; }
      button { background: #7dd3c0; border: 0; }
    </style>
  </head>
  <body>
    <main>
      <h1>${projectName}</h1>
      <form id="booking-form">
        <label>Name <input name="guestName" required /></label>
        <button type="submit">Book</button>
      </form>
      <pre id="status"></pre>
    </main>
    <script>
      const form = document.getElementById("booking-form");
      const status = document.getElementById("status");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        status.textContent = "saving";
        try {
          await fetch("/api/bookings", { method: "POST", body: JSON.stringify({ guestName: "Guest" }) });
          const list = await fetch("/api/bookings");
          status.textContent = await list.text();
        } catch (error) {
          status.textContent = "error";
        }
      });
    </script>
  </body>
</html>
\`\`\`

### FILE: frontend/booking-form.tsx
\`\`\`tsx
export function BookingForm() {
  async function onSubmit() {
    await fetch("/api/bookings", { method: "POST" });
    await fetch("/api/bookings");
  }
  return <form onSubmit={onSubmit}>Book</form>;
}
\`\`\`
`,

  BACKEND_DEVELOPER: (projectName) => `# [MOCK] Backend Deliverable: ${projectName}

### FILE: backend/src/routes/bookings.ts
\`\`\`ts
const bookings: Array<{ guestName: string }> = [];

export async function POST_api_bookings(input: { guestName?: string }): Promise<{ ok: boolean }> {
  if (!input.guestName || !input.guestName.trim()) {
    throw new Error("INVALID_NAME");
  }
  bookings.push({ guestName: input.guestName.trim() });
  return { ok: true };
}

export async function GET_api_bookings(): Promise<Array<{ guestName: string }>> {
  return bookings;
}

export const routes = {
  "POST /api/bookings": POST_api_bookings,
  "GET /api/bookings": GET_api_bookings,
};
\`\`\`
`,
};

export interface MockCompletionOptions {
  qaReportCount?: number;
}

export function generateMockCompletion(
  role: AgentRole,
  projectName: string,
  options: MockCompletionOptions = {},
): string {
  const name = projectName.trim() || "Untitled project";
  if (role === "QA_TESTER") {
    return mockQaReport(name, options.qaReportCount ?? 0);
  }
  return OUTPUTS[role](name);
}

function mockQaReport(projectName: string, qaReportCount: number): string {
  if (qaReportCount === 0) {
    return `# [MOCK] QA Report: ${projectName}

## Checks
- FILE blocks are present
- preview/index.html is present
- API paths exist but confirmation copy is missing
- Submit errors are not shown to the guest

## Result
Blocking defects found in mock review. Work is returned to development.

## Recommendation
NO-GO until frontend confirmation and backend validation messages are fixed.

VERDICT: FAIL
REWORK: FRONTEND_DEVELOPER, BACKEND_DEVELOPER
`;
  }

  return `# [MOCK] QA Report: ${projectName}

## Checks
- FILE blocks present for frontend and backend
- preview/index.html present
- API CONTRACT paths POST /api/bookings and GET /api/bookings appear in backend and frontend
- Previous defects were addressed in this rework round

## Result
Artifact review completed in mock mode. No external service or deployed environment was tested.

## Recommendation
Ready for local preview and ZIP delivery.

VERDICT: PASS
`;
}
