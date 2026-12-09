import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isTrustedGithubUrl,
  isReleaseApkAsset,
  selectApkAsset,
  parseSha256Sums,
  formatReleasePayload
} = require("../api/latest-release.js");

const SAMPLE_HASH = "a".repeat(64);
const ALT_HASH = "b".repeat(64);

test("selectApkAsset prefers Vesper-latest.apk and ignores debug APKs", () => {
  const assets = [
    {
      name: "Vesper-debug.apk",
      size: 31000000,
      browser_download_url: "https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-debug.apk"
    },
    {
      name: "Vesper-v2.3.0.apk",
      size: 35498061,
      browser_download_url: "https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-v2.3.0.apk"
    },
    {
      name: "Vesper-latest.apk",
      size: 35498061,
      browser_download_url: "https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"
    }
  ];

  const chosen = selectApkAsset(assets, "v2.3.0");
  assert.equal(chosen.name, "Vesper-latest.apk");
  assert.equal(isReleaseApkAsset(assets[0]), false);
});

test("selectApkAsset falls back to versioned release APK when Vesper-latest.apk is absent", () => {
  const assets = [
    {
      name: "Vesper-v2.4.0.apk",
      size: 36000000,
      browser_download_url: "https://github.com/kzen390-debug/vesper/releases/download/v2.4.0/Vesper-v2.4.0.apk"
    }
  ];
  const chosen = selectApkAsset(assets, "v2.4.0");
  assert.equal(chosen.name, "Vesper-v2.4.0.apk");
});

test("parseSha256Sums matches exact APK name or identical-size sibling APK", () => {
  const sums = `${SAMPLE_HASH}  Vesper-v2.3.0.apk\n${ALT_HASH}  Vesper-latest.apk\n`;
  const exact = parseSha256Sums(sums, "Vesper-latest.apk", ["Vesper-v2.3.0.apk", "Vesper-latest.apk"]);
  assert.equal(exact.sha256, ALT_HASH);

  const singleSums = `${SAMPLE_HASH}  Vesper-v2.3.0.apk\n`;
  const sibling = parseSha256Sums(singleSums, "Vesper-latest.apk", ["Vesper-v2.3.0.apk", "Vesper-latest.apk"]);
  assert.equal(sibling.sha256, SAMPLE_HASH);
});

test("formatReleasePayload excludes draft and prerelease entries", () => {
  const draftRes = formatReleasePayload({ draft: true, prerelease: false, assets: [] }, null, null);
  assert.equal(draftRes.status, "unavailable");

  const preRes = formatReleasePayload({ draft: false, prerelease: true, assets: [] }, null, null);
  assert.equal(preRes.status, "unavailable");
});

test("isTrustedGithubUrl rejects untrusted or non-HTTPS URLs", () => {
  assert.equal(isTrustedGithubUrl("https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"), true);
  assert.equal(isTrustedGithubUrl("http://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"), false);
  assert.equal(isTrustedGithubUrl("https://evil.example/Vesper-latest.apk"), false);
});
