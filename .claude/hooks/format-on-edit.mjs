// PostToolUse hook: runs Prettier on each file Claude edits or writes,
// so every teammate's agent produces the same formatting.
// Never blocks: if Prettier is not installed or the file can't be parsed, it does nothing.

import { execFileSync } from "node:child_process";

let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  let file = "";
  try {
    file = JSON.parse(raw || "{}").tool_input?.file_path ?? "";
  } catch {
    process.exit(0);
  }
  if (!/\.(m?js|cjs|jsx|ts|tsx|json|css|html|md|ya?ml)$/i.test(file)) process.exit(0);

  try {
    execFileSync("npx", ["--no-install", "prettier", "--write", file], {
      stdio: "ignore",
      shell: true, // needed on Windows, where npx is npx.cmd
      timeout: 20000,
    });
  } catch {
    // Prettier missing or failed: leave the file as Claude wrote it.
  }
  process.exit(0);
});
