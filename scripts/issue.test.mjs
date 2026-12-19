import test from "node:test";
import assert from "node:assert/strict";
import { inspect, validate } from "./issue.mjs";

const labels = [{ name: "team:testing" }];
const body =
  "## Goal\nShow when the server is ready.\n## Done when\n- [ ] GET /health returns 200.\n- [ ] Unknown paths return 404.";
const issue = { labels, body };
const evidence =
  "## Verification\n1. Health test returned 200.\n2. Unknown route returned 404.";

test("valid issue event and ordered QA results", () => {
  assert.equal(inspect({ issue }), 2);
  assert.equal(validate(issue, { body: evidence }), 2);
});
test("form headings, comments, checked tasks and Windows line endings", () => {
  assert.equal(
    validate({
      labels,
      body:
        body
          .replaceAll("##", "###")
          .replaceAll("\n", "\r\n")
          .replace("[ ]", "[x]") + "\n<!-- note -->",
    }),
    2,
  );
});
for (const [name, value] of Object.entries({
  empty: "",
  missingGoal: body.replace("## Goal", "## Context"),
  blankGoal: body.replace("Show when the server is ready.", "<!-- fill -->"),
  placeholder: body.replace("GET /health returns 200.", "TODO"),
  malformed: body.replace("[ ]", "[?]"),
  incomplete: body + "\n- [ ]",
  noTasks:
    "## Goal\nCheck health\n## Done when\n## Context\n- [ ] Health returns 200",
  duplicate: body + "\n## Done when\n- [ ] Another task",
}))
  test("reject " + name, () =>
    assert.throws(() => validate({ labels, body: value })),
  );
test("missing and unknown ownership", () => {
  for (const names of [[], ["ci"], ["team:unknown"]])
    assert.throws(
      () => validate({ body, labels: names.map((name) => ({ name })) }),
      /team/,
    );
});
test("reject missing, duplicate, placeholder and extra evidence", () => {
  for (const value of [
    "",
    evidence.split("2.")[0],
    evidence.replace("2.", "1."),
    evidence.replace("Unknown route returned 404.", "<!-- pending -->"),
    evidence + "\n3. Extra result",
  ])
    assert.throws(() => validate(issue, { body: value }), /Verification/);
});
test("reject mismatched closing reference before API access", () => {
  assert.throws(
    () =>
      inspect({
        pull_request: { head: { ref: "ci/38-example" }, body: "Closes #39" },
      }),
    /Closes/,
  );
});
