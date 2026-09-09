import assert from "node:assert/strict";
import test from "node:test";
import { createZip } from "@/lib/zip";

test("createZip writes a PK zip containing the file path", () => {
  const zip = createZip([{ path: "docs/readme.md", content: "hello office" }]);
  assert.equal(zip.subarray(0, 2).toString("utf8"), "PK");
  assert.match(zip.toString("binary"), /docs\/readme\.md/);
  assert.ok(zip.length > 40);
});
