import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isTrustedGithubUrl,
  isReleaseApkAsset,
  selectApkAsset,
  formatReleasePayload
} = require("../api/latest-release.js");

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

test("formatReleasePayload excludes draft/prerelease and omits checksum/repository", () => {
  const draftRes = formatReleasePayload({ draft: true, prerelease: false, assets: [] });
  assert.equal(draftRes.status, "unavailable");

  const okRes = formatReleasePayload({
    draft: false,
    prerelease: false,
    tag_name: "v2.3.0",
    name: "Vesper v2.3.0",
    published_at: "2026-12-09T02:04:39Z",
    assets: [
      {
        name: "Vesper-latest.apk",
        size: 35498061,
        browser_download_url: "https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"
      }
    ]
  });
  assert.equal(okRes.status, "ok");
  assert.equal("checksum" in okRes.release, false);
  assert.equal("repository" in okRes, false);
});

test("isTrustedGithubUrl rejects untrusted or non-HTTPS URLs", () => {
  assert.equal(isTrustedGithubUrl("https://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"), true);
  assert.equal(isTrustedGithubUrl("http://github.com/kzen390-debug/vesper/releases/download/v2.3.0/Vesper-latest.apk"), false);
  assert.equal(isTrustedGithubUrl("https://evil.example/Vesper-latest.apk"), false);
});
