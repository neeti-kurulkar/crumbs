// Builds the game and puts it on the gh-pages branch, which GitHub Pages serves.
import { execFileSync, execSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";

const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const [url, name, email] = [git(["remote", "get-url", "origin"]), git(["config", "user.name"]), git(["config", "user.email"])];
execSync("npm run build", { stdio: "inherit" });
rmSync("dist/.git", { recursive: true, force: true });
writeFileSync("dist/.nojekyll", "");
git(["init", "-q", "-b", "gh-pages"], "dist");
git(["add", "-A"], "dist");
git(["-c", `user.name=${name}`, "-c", `user.email=${email}`, "commit", "-q", "-m", "Publish the game"], "dist");
git(["push", "-q", "-f", url, "gh-pages"], "dist");
rmSync("dist/.git", { recursive: true, force: true });
console.log("Published. GitHub takes a minute or so to show it.");
