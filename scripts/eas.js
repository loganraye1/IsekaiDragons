#!/usr/bin/env node
// Runs eas-cli with EAS_NO_VCS=1, so EAS uploads the project folder filtered by
// .easignore (~115 MB) instead of a git copy that carries every PNG master in
// its history (~1.1 GB). Prompts still work: run it in your own terminal.
//   npm run build:ios      build for the App Store / TestFlight
//   npm run submit:ios     send the latest build to App Store Connect
//   node scripts/eas.js <any eas-cli arguments>
const { spawnSync } = require("child_process");
const result = spawnSync("npx", ["eas-cli", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, EAS_NO_VCS: "1" },
});
process.exit(result.status ?? 1);
