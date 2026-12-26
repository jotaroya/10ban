// Netlify のビルドで動く。音声を公開リポジトリから取ってくる。
// 1本でも足りない・中身が違うときは失敗させ、公開中のサイトを残す。
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const { commit, files } = JSON.parse(readFileSync("audio-manifest.json", "utf8"));
const todo = Object.entries(files);
const count = todo.length;

await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next; (next = todo.shift()); ) {
    const [path, want] = next;
    const res = await fetch(encodeURI(`https://raw.githubusercontent.com/jotaroya/10ban/${commit}/public/${path}`));
    if (!res.ok) throw new Error(`取れない: ${path} (${res.status})`);
    const body = Buffer.from(await res.arrayBuffer());
    if (createHash("sha256").update(body).digest("hex") !== want) throw new Error(`中身が違う: ${path}`);
    mkdirSync(dirname(`site/${path}`), { recursive: true });
    writeFileSync(`site/${path}`, body);
  }
}));
console.log(`音声${count}本`);
