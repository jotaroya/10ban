// out/ から、Netlify に送るフォルダ netlify-dist/ を作る（npm run build:netlify の最後に動く）。
// 音声は全部で350MBあり一度に送れないので、一覧だけを送り、Netlify のビルドのときに
// このリポジトリから取ってくる（fetch-audio.mjs）。音声を直したら、先に push してから作る。
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const OUT = "netlify-dist";
rmSync(OUT, { recursive: true, force: true });
cpSync("out", `${OUT}/site`, { recursive: true, filter: (p) => p !== "out/audio" });
for (const f of ["netlify.toml", "fetch-audio.mjs"]) cpSync(`netlify/${f}`, `${OUT}/${f}`);

const commit = execFileSync("git", ["log", "-1", "--format=%H", "--", "public/audio"], { encoding: "utf8" }).trim();
const files = {};
for (const e of readdirSync("public/audio", { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const path = `${e.parentPath}/${e.name}`.replace(/^public\//, "");
  files[path] = createHash("sha256").update(readFileSync(`public/${path}`)).digest("hex");
}
writeFileSync(`${OUT}/audio-manifest.json`, JSON.stringify({ commit, files }, null, 1));
console.log(`音声${Object.keys(files).length}本の一覧を作った（${commit.slice(0, 7)}）`);
