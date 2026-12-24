import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { env, stdout } from "node:process";
import { validate } from "./issue.mjs";

const repo = "Malak-web360/sdm-2026-game";
const project = "PVT_kwHOFdX9Ys4BvJhM";
const field = "PVTSSF_lAHOFdX9Ys4BvJhMzhtK1HM";
const checks = {
  check: "CI",
  security: "CI",
  container: "Container smoke test",
  commits: "Conventional Commits and issue references",
  intake: "Development issue validation",
  gameplay: "Two-player browser test",
};

export function advance(event, api) {
  const run = event.workflow_run;
  let number = event.inputs?.issue;
  let pr;
  if (run) {
    if (
      run.event !== "pull_request" ||
      run.conclusion !== "success" ||
      run.head_repository?.full_name !== repo ||
      run.pull_requests.length !== 1
    )
      return;
    pr = api.pr(run.pull_requests[0].number);
    if (
      pr.state !== "OPEN" ||
      pr.isDraft ||
      pr.isCrossRepository ||
      pr.baseRefName !== "main" ||
      pr.headRefOid !== run.head_sha
    )
      return;
    if (!checksPassed(pr.statusCheckRollup)) return;
    number = pr.headRefName.match(/^[a-z]+\/(\d+)-/)?.[1];
    const links = [...pr.body.matchAll(/^Closes #(\d+) *\r?$/gm)];
    if (links.length !== 1 || links[0][1] !== number) return;
  }
  if (!/^[1-9]\d*$/.test(number)) return;
  const issue = api.issue(number);
  if (issue.state !== "open" || issue.pull_request) return;
  validate(issue, pr);
  const item = api.item(number, pr?.number, run?.head_sha);
  if (!item || item.isArchived) return;
  const status = item.fieldValueByName?.optionId;
  if (run) {
    if (status === "47fc9ee4") return api.move(item.id, "31c9dfa2");
    return;
  }
  if (!issue.labels.some((l) => l.name === "planning:approved")) return;
  if (event.inputs.transition === "ready" && status === "f75ad846")
    return api.move(item.id, "745d755a");
  if (event.inputs.transition === "start" && status === "745d755a")
    return api.move(item.id, "47fc9ee4");
}

export function checksPassed(rollup) {
  return Object.entries(checks).every(([name, workflow]) => {
    const jobs = rollup.filter((job) => job.name === name);
    return jobs.length > 0 && jobs.every(
      (job) =>
        job.workflowName === workflow &&
        job.status === "COMPLETED" &&
        job.conclusion === "SUCCESS",
    );
  });
}

function gh(...args) {
  return JSON.parse(execFileSync("gh", args, { encoding: "utf8" }));
}

const api = {
  pr: (n) =>
    gh(
      "pr",
      "view",
      String(n),
      "--repo",
      repo,
      "--json",
      "number,body,state,isDraft,isCrossRepository,baseRefName,headRefName,headRefOid,statusCheckRollup",
    ),
  issue: (n) => gh("api", "repos/" + repo + "/issues/" + n),
  item(n, pull, sha) {
    env.GH_TOKEN = env.BOARD_TOKEN;
    const link = pull
      ? "pullRequest(number:$pull){state headRefOid closingIssuesReferences(first:2){totalCount nodes{id}}}"
      : "";
    const result = gh(
      "api",
      "graphql",
      "-F",
      "n=" + n,
      ...(pull ? ["-F", "pull=" + pull] : []),
      "-f",
      "query=query($n:Int!" +
        (pull ? ",$pull:Int!" : "") +
        '){repository(owner:"Malak-web360",name:"sdm-2026-game"){' +
        link +
        ' issue(number:$n){id state projectItems(first:100){nodes{id isArchived project{id} fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId}}}}}}}',
    );
    const { issue, pullRequest } = result.data.repository;
    if (issue.state !== "OPEN") return;
    if (
      pull &&
      (pullRequest.state !== "OPEN" ||
        pullRequest.headRefOid !== sha ||
        pullRequest.closingIssuesReferences.totalCount !== 1 ||
        pullRequest.closingIssuesReferences.nodes[0].id !== issue.id)
    )
      return;
    return issue.projectItems.nodes.find((i) => i.project.id === project);
  },
  move(id, option) {
    const result = gh(
      "api",
      "graphql",
      "-f",
      "item=" + id,
      "-f",
      "option=" + option,
      "-f",
      'query=mutation($item:ID!,$option:String!){updateProjectV2ItemFieldValue(input:{projectId:"' +
        project +
        '",fieldId:"' +
        field +
        '",itemId:$item,value:{singleSelectOptionId:$option}}){projectV2Item{id}}}',
    );
    return result.data.updateProjectV2ItemFieldValue.projectV2Item.id === id;
  },
};

if (import.meta.main) {
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  if (!env.BOARD_TOKEN) throw Error("Missing project-board credential");
  const moved = advance(event, api);
  stdout.write(moved ? "Updated project status\n" : "No eligible transition\n");
}
