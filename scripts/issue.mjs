import { json } from "node:stream/consumers";
import { stdin } from "node:process";
import { readFileSync } from "node:fs";
import { env } from "node:process";
import { execFileSync } from "node:child_process";

function clean(body) {
  return (body ?? "")
    .replaceAll("\r", "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
}

function section(body, title) {
  const parts = clean(body)
    .split(/^#{2,3} +/m)
    .slice(1)
    .filter((part) => part.split("\n")[0].trim() === title);
  if (parts.length !== 1) throw Error("Expected one heading for " + title);
  return parts[0]
    .split("\n")
    .slice(1)
    .map((s) => s.trim())
    .filter(Boolean);
}

function meaningful(text) {
  return (
    /\p{L}/u.test(text) &&
    !/^(todo|tbd|n\/a|_no response_|describe an observable result|specify how to verify it and an edge case)[.! ]*$/i.test(
      text,
    )
  );
}

export function validate(issue, pr) {
  if (
    !issue.labels.some((l) =>
      /^team:(gameplay|frontend|backend|testing|devops)$/.test(l.name),
    )
  )
    throw Error("Apply a recognized team label");
  if (!meaningful(section(issue.body, "Goal").join(" ")))
    throw Error("Describe the goal");
  const tasks = section(issue.body, "Done when");
  if (
    !tasks.length ||
    tasks.some(
      (line) => !meaningful(line.match(/^- \[[ xX]\] +(.+)$/)?.[1] ?? ""),
    )
  )
    throw Error(
      "Use one filled checkbox per observable outcome under Done when",
    );
  if (pr) {
    const evidence = section(pr.body, "Verification").filter((line) =>
      /^\d+\./.test(line),
    );
    if (
      tasks.length !== evidence.length ||
      tasks.some(
        (_, i) =>
          !evidence[i].startsWith(i + 1 + ". ") ||
          !meaningful(evidence[i].slice(evidence[i].indexOf(" ") + 1)),
      )
    )
      throw Error(
        "Number one Verification result per Done when task, in order",
      );
  }
  return tasks.length;
}

export function inspect(event) {
  const pr = event.pull_request;
  if (!pr) return validate(event.issue);
  const number = pr.head.ref.match(/^[a-z]+\/([1-9]\d*)-/)?.[1];
  const links = [...clean(pr.body).matchAll(/^Closes #([1-9]\d*) *$/gm)];
  if (!number || links.length !== 1 || links[0][1] !== number)
    throw Error("Match the branch to a single Closes #N line");
  const issue = JSON.parse(
    execFileSync(
      "gh",
      ["api", "repos/" + env.GITHUB_REPOSITORY + "/issues/" + number],
      { encoding: "utf8" },
    ),
  );
  if (issue.pull_request || issue.state !== "open")
    throw Error("Reference an open issue");
  return validate(issue, pr);
}

if (import.meta.main) {
  const count = inspect(
    env.GITHUB_EVENT_PATH
      ? JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"))
      : await json(stdin),
  );
  globalThis.console.log("Validated criteria:", count);
}
