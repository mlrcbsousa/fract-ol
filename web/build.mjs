// Inline the bundle into one self-contained index.html, stamped with the
// version (git describe) so tests can check the live site serves the deployed commit.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const git = (...a) => { try { return execFileSync("git", a, { encoding: "utf8" }).trim(); } catch { return ""; } };
const sha = process.env.GITHUB_SHA || git("rev-parse", "HEAD") || "unknown";
const version = git("describe", "--tags", "--always", "--dirty") || sha.slice(0, 7);
const js = readFileSync("dist/app.js", "utf8").replace(/<\/script/g, "<\\/script");
const html = readFileSync("index.template.html", "utf8")
  .replace("/*BUNDLE*/", () => js)
  .replaceAll("__VERSION__", version)
  .replace("__SHA__", sha);
writeFileSync("dist/index.html", html);
writeFileSync("dist/version.json", JSON.stringify({ version, sha, built: new Date().toISOString() }, null, 2) + "\n");
console.log("dist/index.html", version, html.length, "bytes");
