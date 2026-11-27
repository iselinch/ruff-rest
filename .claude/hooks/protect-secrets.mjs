// PreToolUse hook: blocks any Claude tool call that touches a secret file.
// Claude Code sends the tool call as JSON on stdin. Exit code 2 blocks the call,
// and the stderr message is shown to Claude so it knows why.
//
// Blocked:  .env, .env.local, .env.production, arduino_secrets.h  (also inside shell commands)
//           and mobile signing/push credentials: credentials.json, google-services.json,
//           GoogleService-Info.plist, *.p8, *.p12, *.jks, *.keystore
// Allowed:  .env.example, arduino_secrets.example.h, src/env.js

const SECRET = new RegExp(
  [
    /(^|[\\/\s"'=])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s"';|&)])/.source,
    /arduino_secrets\.h\b/.source,
    /(^|[\\/\s"'=])(credentials\.json|google-services\.json|GoogleService-Info\.plist)\b/.source,
    /\.(p8|p12|jks|keystore)(?=$|[\s"';|&)])/.source,
  ].join("|"),
);

let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  let call = {};
  try {
    call = JSON.parse(raw || "{}");
  } catch {
    process.exit(0); // unreadable input: don't block normal work
  }
  const { tool_name = "tool", tool_input = {} } = call;
  const target = [tool_input.file_path, tool_input.path, tool_input.pattern, tool_input.command]
    .filter(Boolean)
    .join(" ");

  if (SECRET.test(target)) {
    console.error(
      `Blocked ${tool_name}: secret files (.env, arduino_secrets.h) are off limits for agents. ` +
        "Use .env.example / arduino_secrets.example.h, or ask a human to edit the real file.",
    );
    process.exit(2);
  }
  process.exit(0);
});
