#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const version = pkg.version;
const filesDir = process.env.RELEASE_FILES_DIR || join(root, "release-files");
const repository = process.env.GITHUB_REPOSITORY || "lonestill/izimarket-desktop";
const refName = process.env.GITHUB_REF_NAME || "";
const tag = process.env.RELEASE_TAG || (refName.startsWith("v") ? refName : `v${version}`);
const baseUrl = `https://github.com/${repository}/releases/download/${tag}`;

if (!existsSync(filesDir)) {
  throw new Error(`Release files directory not found: ${filesDir}`);
}

const files = readdirSync(filesDir);

function findOne(suffix, exclude = []) {
  const matches = files
    .filter((name) => name.endsWith(suffix) && !exclude.some((part) => name.endsWith(part)))
    .filter((name) => !name.endsWith(".sig"))
    .sort();
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${suffix} artifact in ${filesDir}, found: ${matches.join(", ") || "none"}`);
  }
  return join(filesDir, matches[0]);
}

function platformEntry(artifact) {
  const signaturePath = `${artifact}.sig`;
  if (!existsSync(signaturePath)) {
    throw new Error(`Signature not found for ${artifact}: ${signaturePath}`);
  }
  return {
    signature: readFileSync(signaturePath, "utf8").trim(),
    url: `${baseUrl}/${encodeURIComponent(basename(artifact))}`,
  };
}

const mac = findOne(".app.tar.gz");
const windows = findOne(".exe");
const linux = findOne(".AppImage");

const manifest = {
  version,
  notes: process.env.RELEASE_NOTES || `IziMarket Desktop ${version} beta`,
  pub_date: new Date().toISOString(),
  platforms: {
    "darwin-aarch64": platformEntry(mac),
    "darwin-x86_64": platformEntry(mac),
    "windows-x86_64": platformEntry(windows),
    "linux-x86_64": platformEntry(linux),
  },
};

const output = join(filesDir, "latest.json");
mkdirSync(filesDir, { recursive: true });
writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${output}`);
for (const [platform, entry] of Object.entries(manifest.platforms)) {
  console.log(`${platform}: ${entry.url}`);
}
