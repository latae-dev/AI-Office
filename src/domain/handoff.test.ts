import assert from "node:assert/strict";
import test from "node:test";
import { handoffTargetsForCompletion } from "@/domain/handoff";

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

test("QA completion has no next agent desk", () => {
  assert.deepEqual(handoffTargetsForCompletion("QA_TESTER", "DONE", true), []);
});
