import assert from "node:assert/strict";
import test from "node:test";
import { generateMockCompletion } from "@/services/mock-llm";
import { AGENT_ROLES } from "@/types/office";
import { reviewDelivery } from "@/domain/qa-review";

test("mock LLM returns a non-empty role deliverable without network access", () => {
  for (const role of AGENT_ROLES) {
    const content = generateMockCompletion(role, "Mock Project");
    assert.match(content, /^\# \[MOCK\]/);
    assert.match(content, /Mock Project/);
    assert.ok(content.length > 100);
  }
});

test("mock LLM handles an empty project name", () => {
  const content = generateMockCompletion("PRODUCT_MANAGER", "  ");
  assert.match(content, /Untitled project/);
});

test("first mock QA report fails and asks developers to rework", () => {
  const qaReport = generateMockCompletion("QA_TESTER", "Mock Project");
  assert.match(qaReport, /VERDICT: FAIL/);
  const review = reviewDelivery({
    frontendContent: generateMockCompletion("FRONTEND_DEVELOPER", "Mock Project"),
    backendContent: generateMockCompletion("BACKEND_DEVELOPER", "Mock Project"),
    architectureContent: generateMockCompletion("ARCHITECT", "Mock Project"),
    qaReport,
  });
  assert.equal(review.passed, false);
  assert.ok(review.reworkRoles.includes("FRONTEND_DEVELOPER"));
  assert.ok(review.reworkRoles.includes("BACKEND_DEVELOPER"));
});

test("second mock QA report passes after rework", () => {
  const review = reviewDelivery({
    frontendContent: generateMockCompletion("FRONTEND_DEVELOPER", "Mock Project"),
    backendContent: generateMockCompletion("BACKEND_DEVELOPER", "Mock Project"),
    architectureContent: generateMockCompletion("ARCHITECT", "Mock Project"),
    qaReport: generateMockCompletion("QA_TESTER", "Mock Project", { qaReportCount: 1 }),
  });
  assert.equal(review.passed, true, review.errorLog);
});
