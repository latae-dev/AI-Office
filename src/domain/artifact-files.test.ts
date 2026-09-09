import assert from "node:assert/strict";
import test from "node:test";
import {
  collectDeliveryFiles,
  parseApiContract,
  parseArtifactFiles,
  sanitizeFilePath,
  slugifyFilename,
} from "@/domain/artifact-files";
import { parseQaVerdict, reviewDelivery } from "@/domain/qa-review";

test("parses FILE blocks and rejects unsafe paths", () => {
  const files = parseArtifactFiles(`### FILE: frontend/app.tsx
\`\`\`tsx
export const App = () => <main />;
\`\`\`

### FILE: ../secret.ts
\`\`\`ts
bad
\`\`\`
`);
  assert.deepEqual(
    files.map((file) => file.path),
    ["frontend/app.tsx"],
  );
  assert.equal(sanitizeFilePath("../etc/passwd"), null);
});

test("collects latest code files and documents for delivery", () => {
  const files = collectDeliveryFiles([
    { type: "SPEC", content: "stories" },
    { type: "FRONTEND_CODE", content: "old" },
    {
      type: "FRONTEND_CODE",
      content: `### FILE: preview/index.html
\`\`\`html
<html></html>
\`\`\`
`,
    },
    {
      type: "BACKEND_CODE",
      content: `### FILE: backend/api.ts
\`\`\`ts
app.post("/api/bookings")
\`\`\`
`,
    },
  ]);
  assert.deepEqual(
    files.map((file) => file.path).sort(),
    ["backend/api.ts", "docs/spec.md", "preview/index.html"],
  );
});

test("parses API contract lines", () => {
  assert.deepEqual(parseApiContract("POST /api/bookings\nGET /api/bookings/:id"), [
    { method: "POST", path: "/api/bookings" },
    { method: "GET", path: "/api/bookings/:id" },
  ]);
});

test("slugifies zip filenames", () => {
  assert.equal(slugifyFilename("เว็บ จองโต๊ะ"), "project");
  assert.equal(slugifyFilename("Table Booking"), "table-booking");
});

test("QA verdict parsing and file review", () => {
  assert.deepEqual(parseQaVerdict("VERDICT: FAIL\nREWORK: FRONTEND_DEVELOPER"), {
    passed: false,
    reworkRoles: ["FRONTEND_DEVELOPER"],
  });

  const failing = reviewDelivery({
    frontendContent: "no files",
    backendContent: "no files",
    architectureContent: "POST /api/bookings",
    qaReport: "VERDICT: PASS",
  });
  assert.equal(failing.passed, false);
  assert.ok(failing.reworkRoles.includes("FRONTEND_DEVELOPER"));
  assert.ok(failing.reworkRoles.includes("BACKEND_DEVELOPER"));
});
