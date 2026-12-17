// Starts the production server for e2e tests, building first if no build exists.
import { existsSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";

const port = process.argv[2] ?? "3100";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
if (!existsSync(".next/BUILD_ID")) {
  const r = spawnSync(npm, ["run", "build"], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const child = spawn(npm, ["run", "start", "--", "-p", port], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
