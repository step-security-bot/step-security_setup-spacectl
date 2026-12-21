import * as core from "@actions/core";
import * as tc from "@actions/tool-cache";
import * as github from "@actions/github";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

const downloadURL = "https://github.com/spacelift-io/spacectl/releases/download";

/**
 * Downloads the Spacectl binary from GitHub.
 * It also caches it, so that subsequent runs of the action can use the cached version.
 * @returns The path of the extracted binary.
 */
export async function installAndGetFolder(): Promise<string> {
  const version = await getVersion();
  const arch = getArchitecture();
  core.setOutput("version", version);

  const cached = tc.find("spacectl", version, arch);
  if (cached) {
    core.info(`Found cached Spacectl at ${cached}`);
    return cached;
  }

  const assetURL = await getAssetURL(version, arch);
  core.info(`Downloading Spacectl from ${assetURL}`);

  const zipPath = await tc.downloadTool(assetURL);
  await verifyChecksum(zipPath, version, assetURL);
  const extractedFolder = await tc.extractZip(zipPath, path.join(os.homedir(), "spacectl"));
  core.info(`Extracted Spacectl to ${extractedFolder}`);

  await saveToCache(extractedFolder, version, arch);

  return extractedFolder;
}

/**
 * Verifies the SHA-256 of the downloaded zip against the SHA256SUMS file published with the release.
 * Throws if the checksums file is unavailable, has no entry for the asset, or the hashes differ.
 */
async function verifyChecksum(zipPath: string, version: string, assetURL: string): Promise<void> {
  const assetName = assetURL.substring(assetURL.lastIndexOf("/") + 1);
  const sumsURL = `${downloadURL}/${version}/spacectl_${version.substring(1)}_SHA256SUMS`;

  core.info(`Verifying checksum of ${assetName} using ${sumsURL}`);
  const sumsPath = await tc.downloadTool(sumsURL);
  const sums = await fs.promises.readFile(sumsPath, "utf8");

  // Each line has the format "<hex sha256>  <filename>"
  const expected = sums
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .find((parts) => parts.length === 2 && parts[1].replace(/^\*/, "") === assetName)?.[0]
    ?.toLowerCase();

  if (!expected) {
    throw new Error(`No checksum found for ${assetName} in ${sumsURL}`);
  }

  const actual = crypto
    .createHash("sha256")
    .update(await fs.promises.readFile(zipPath))
    .digest("hex");

  if (actual !== expected) {
    throw new Error(`Checksum mismatch for ${assetName}: expected ${expected}, got ${actual}`);
  }

  core.info("Checksum verified");
}

/**
 * Saves the extracted binary's parent folder to the cache.
 */
async function saveToCache(extractedFolder: string, version: string, arch: string): Promise<void> {
  const cachedPath = await tc.cacheDir(extractedFolder, "spacectl", version, arch);

  core.info(`Cached Spacectl to ${cachedPath}`);
}

/**
 * Returns the URL of the Spacectl zip file for the given version and architecture.
 * @returns The URL of the Spacectl zip file.
 * @example "https://github.com/spacelift-io/spacectl/releases/download/v0.12.0/spacectl_0.12.0_linux_arm64.zip"
 */
async function getAssetURL(version: string, arch: string): Promise<string> {
  const versionWithoutLeadingV = version.substring(1);
  const platform = getPlatform();

  return `${downloadURL}/${version}/spacectl_${versionWithoutLeadingV}_${platform}_${arch}.zip`;
}

/**
 * Determines the version of Spacectl to download.
 * If the user didn't explicitly provide any, we'll use the latest version.
 * @returns The version of Spacectl to download.
 * @example "v0.1.0"
 */
async function getVersion(): Promise<string> {
  let version = core.getInput("version");

  // If version is specified, let's prepend a "v" to it
  if (version && version !== "latest" && version[0] !== "v") {
    version = `v${version}`;
  }

  // If version is not specified, we default to the latest
  if (!version || version === "latest") {
    version = await getLatestVersion();
  } else if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
    // Reject anything that isn't a plain semver tag, since it ends up in the download URL path
    throw new Error(`Invalid version "${version}". Expected "latest" or a version like "1.30.0" or "v1.30.0".`);
  }

  core.info(`Installing version ${version} of Spacectl`);

  return version;
}

/**
 * Gets the latest version of Spacectl from GitHub.
 * We filter out drafts and pre-releases.
 * @returns The latest version of Spacectl with a "v" prefix.
 * @example "v0.1.0"
 */
async function getLatestVersion(): Promise<string> {
  const octokit = github.getOctokit(core.getInput("github-token"), {
    baseUrl: "https://api.github.com",
  });

  const releaseResponse = await octokit.rest.repos.getLatestRelease({
    owner: "spacelift-io",
    repo: "spacectl",
  });

  if (!releaseResponse.data?.tag_name) {
    const errMsg = "Could not find any releases for Spacectl. GitHub outage perhaps? https://www.githubstatus.com/";
    core.setFailed(errMsg);
    throw new Error(errMsg);
  }

  return releaseResponse.data.tag_name;
}

/**
 * Copy-pasta of:
 * https://github.com/actions/setup-go/blob/30b9ddff1180797dbf0efc06837929f98bdf7af7/src/system.ts
 * @returns The platform name.
 * @example "linux"
 */
function getPlatform(): string {
  let platform = os.platform().toString();

  if (platform === "win32") {
    platform = "windows";
  }

  return platform;
}

/**
 * Copy-pasta of:
 * https://github.com/actions/setup-go/blob/30b9ddff1180797dbf0efc06837929f98bdf7af7/src/system.ts
 * @returns The architecture name.
 * @example "amd64"
 */
function getArchitecture(): string {
  let arch: string = os.arch();

  switch (arch) {
    case "x64":
      arch = "amd64";
      break;
    case "x32":
      arch = "386";
      break;
    case "arm":
      arch = "armv6l";
      break;
  }

  return arch;
}
