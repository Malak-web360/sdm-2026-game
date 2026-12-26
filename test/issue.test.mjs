import { test } from "node:test";
import assert from "node:assert/strict";
import { validate } from "../scripts/issue.mjs";

const body = `## Goal
Make intake failures visible before development starts.

## Done when
- [ ] An unlabeled issue is rejected.
- [ ] A well-formed issue passes intake.`;
const issue = { body, labels: [{ name: "team:testing" }] };

test("issue intake rejects missing ownership and checklist evidence", () => {
  assert.throws(() => validate({ ...issue, labels: [] }), /recognized team label/);
  assert.throws(
    () => validate({ ...issue, body: "## Goal\nMake intake failures visible." }),
    /Expected one heading for Done when/,
  );
  assert.throws(
    () => validate({ ...issue, body: "## Goal\nMake intake failures visible.\n\n## Done when\n- [ ] TBD" }),
    /one filled checkbox per observable outcome/,
  );
});

test("issue intake accepts a labeled goal and observable checks", () => {
  assert.equal(validate(issue), 2);
});
