import assert from "node:assert/strict";
import test from "node:test";
import { generateMockCompletion } from "@/services/mock-llm";
import { AGENT_ROLES } from "@/types/office";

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
