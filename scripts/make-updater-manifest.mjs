#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const version = pkg.version;

const artifactRoots = [
  join(root, "src-tauri/target/universal-apple-darwin/release/bundle/macos"),
  join(root, "src-tauri/target/release/bundle/macos"),
];

function findArtifact() {
  for (const dir of artifactRoots) {
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".app.tar.gz"))
      .map((name) => join(dir, name));
    if (files.length) {
      files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
      return files[0];
    }
  }
  throw new Error("Updater artifact not found. Build with bundle.createUpdaterArtifacts=true first.");
}

const artifact = findArtifact();
const signaturePath = `${artifact}.sig`;
if (!existsSync(signaturePath)) {
  throw new Error(`Signature not found: ${signaturePath}`);
}
const signature = readFileSync(signaturePath, "utf8").trim();

const repository = process.env.GITHUB_REPOSITORY || "lonestill/izimarket-desktop";
const refName = process.env.GITHUB_REF_NAME || "";
const tag = refName.startsWith("v") ? refName : `v${version}`;
const baseUrl =
  process.env.RELEASE_DOWNLOAD_BASE ||
  `https://github.com/${repository}/releases/download/${tag}`;
const assetUrl = `${baseUrl.replace(/\/$/, "")}/${encodeURIComponent(basename(artifact))}`;

const manifest = {
  version,
  notes: process.env.RELEASE_NOTES || `IziMarket Desktop ${version}`,
  pub_date: new Date().toISOString(),
  platforms: {
    "darwin-aarch64": { signature, url: assetUrl },
    "darwin-x86_64": { signature, url: assetUrl },
  },
};

const outputDir = join(root, "dist-release");
mkdirSync(outputDir, { recursive: true });
const output = process.env.UPDATER_MANIFEST_PATH || join(outputDir, "latest.json");
writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${output}`);
console.log(`Artifact: ${artifact}`);
console.log(`URL: ${assetUrl}`);
