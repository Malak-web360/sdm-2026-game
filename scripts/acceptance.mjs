import { execFileSync } from "node:child_process";
import { argv } from "node:process";

const project = "PVT_kwHOFdX9Ys4BvJhM";
const repository = "Malak-web360/sdm-2026-game";

const query = `query($pr:Int!) {
  repository(owner:"Malak-web360", name:"sdm-2026-game") {
    pullRequest(number:$pr) {
      state isDraft baseRefName headRefName headRefOid createdAt body
      closingIssuesReferences(first:2) {
        nodes {
          number state repository { nameWithOwner }
          projectItems(first:100) {
            nodes {
              project { id }
              fieldValueByName(name:"Status") {
                ... on ProjectV2ItemFieldSingleSelectValue { name }
              }
            }
          }
          timelineItems(last:100,itemTypes:[PROJECT_V2_ITEM_STATUS_CHANGED_EVENT]) {
            nodes {
              ... on ProjectV2ItemStatusChangedEvent {
                project { id } actor { login } previousStatus status createdAt
              }
            }
          }
        }
      }
    }
  }
}`;

export function verify(pr, sha) {
  if (
    !/^[a-f0-9]{40}$/.test(sha) ||
    pr?.headRefOid !== sha ||
    pr.state !== "OPEN" ||
    pr.isDraft ||
    pr.baseRefName !== "main"
  )
    throw Error("Expected an open, ready PR into main at the reviewed SHA");

  const issues = pr.closingIssuesReferences.nodes;
  const issue = issues[0];
  if (
    issues.length !== 1 ||
    issue.repository.nameWithOwner !== repository ||
    issue.state !== "OPEN" ||
    !pr.headRefName.split("/")[1]?.startsWith(issue.number + "-") ||
    !pr.body.split(/\r?\n/).includes("Closes #" + issue.number)
  )
    throw Error(
      "Expected one open local closing issue matching the branch and Closes line",
    );

  const item = issue.projectItems.nodes.find((i) => i.project.id === project);
  if (item?.fieldValueByName?.name !== "Accepted")
    throw Error(
      "Expected Accepted in the game Project. Check status and Project read access",
    );

  const event = issue.timelineItems.nodes.findLast(
    (e) => e.project.id === project,
  );
  if (
    event?.actor?.login !== "Malak-web360" ||
    event.previousStatus !== "QA" ||
    event.status !== "Accepted" ||
    !(Date.parse(event.createdAt) > Date.parse(pr.createdAt))
  )
    throw Error("Missing owner QA to Accepted transition after PR creation");
}

if (import.meta.main) {
  const [, , number, sha] = argv;
  if (!/^[1-9]\d*$/.test(number))
    throw Error("Supply PR number and reviewed SHA");
  const result = JSON.parse(
    execFileSync(
      "gh",
      ["api", "graphql", "-f", "query=" + query, "-F", "pr=" + number],
      { encoding: "utf8" },
    ),
  );
  if (result.errors) throw Error("Cannot verify Project evidence");
  verify(result.data.repository.pullRequest, sha);
}
