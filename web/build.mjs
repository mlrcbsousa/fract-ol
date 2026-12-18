// Inline the bundle into one self-contained index.html.
import { readFileSync, writeFileSync } from "node:fs";
const js = readFileSync("dist/app.js", "utf8").replace(/<\/script/g, "<\\/script");
const html = readFileSync("index.template.html", "utf8").replace("/*BUNDLE*/", () => js);
writeFileSync("dist/index.html", html);
console.log("dist/index.html", html.length, "bytes");
