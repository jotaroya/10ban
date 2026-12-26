import type { NextConfig } from "next";

// GitHub Pages 用の書き出し（npm run build:pages）のときだけ静的ページにする。
// Netlify 用（npm run build:netlify）も静的ページにする。こちらは住所の下に /10ban が付かない。
// 何も付けない npm run build は、これまでどおり。
const pages = process.env.GITHUB_PAGES === "1";
const netlify = process.env.NETLIFY_EXPORT === "1";
const basePath = pages ? "/10ban" : "";

const nextConfig: NextConfig = {
  ...(pages ? { output: "export" as const, basePath } : {}),
  ...(netlify ? { output: "export" as const, trailingSlash: true } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
