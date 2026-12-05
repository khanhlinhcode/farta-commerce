import { execFileSync } from "node:child_process";

import { evaluateRecommendations } from "../recommendations/recommendation-evaluation";

const commit = execFileSync("git", ["describe", "--always", "--dirty"], {
  encoding: "utf8",
}).trim();

process.stdout.write(
  `${JSON.stringify(evaluateRecommendations(commit), null, 2)}\n`,
);
