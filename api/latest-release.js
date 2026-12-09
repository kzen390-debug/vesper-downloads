const REPO_OWNER = "kzen390-debug";
const REPO_NAME = "vesper";
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const RELEASES_LIST_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=10`;
const TRUSTED_DOWNLOAD_HOST = "github.com";
const SHA256_REGEX = /^[a-f0-9]{64}$/i;
const EXCLUDED_APK_TOKENS = /(^|[-_.])(debug|unsigned|androidtest|test)([-_.]|$)/i;

function isTrustedGithubUrl(url) {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === TRUSTED_DOWNLOAD_HOST ||
        parsed.hostname === "objects.githubusercontent.com" ||
        parsed.hostname === "release-assets.githubusercontent.com")
    );
  } catch {
    return false;
  }
}

function isReleaseApkAsset(asset) {
  if (!asset || typeof asset.name !== "string") return false;
  const lower = asset.name.toLowerCase();
  if (!lower.endsWith(".apk")) return false;
  if (EXCLUDED_APK_TOKENS.test(lower)) {
    return false;
  }
  return isTrustedGithubUrl(asset.browser_download_url) && Number(asset.size) > 0;
}

function selectApkAsset(assets, tagName = "") {
  if (!Array.isArray(assets)) return null;
  const validApks = assets.filter(isReleaseApkAsset);
  if (validApks.length === 0) return null;

  const latestAlias = validApks.find(
    (a) => a.name.toLowerCase() === "vesper-latest.apk"
  );
  if (latestAlias) return latestAlias;

  const cleanTag = String(tagName || "").toLowerCase();
  if (cleanTag) {
    const exactVersioned = validApks.find((a) =>
      a.name.toLowerCase().includes(cleanTag)
    );
    if (exactVersioned) return exactVersioned;
  }

  const vesperNamed = validApks.find((a) =>
    a.name.toLowerCase().startsWith("vesper")
  );
  return vesperNamed || validApks[0];
}

function findChecksumAsset(assets) {
  if (!Array.isArray(assets)) return null;
  return (
    assets.find(
      (a) =>
        a &&
        typeof a.name === "string" &&
        (a.name.toLowerCase() === "sha256sums.txt" ||
          a.name.toLowerCase().endsWith(".sha256")) &&
        isTrustedGithubUrl(a.browser_download_url)
    ) || null
  );
}

function parseSha256Sums(text, selectedApkName, allApkNames = []) {
  if (typeof text !== "string" || !text.trim()) return null;
  const entries = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (match) {
      const hash = match[1].toLowerCase();
      const file = match[2].trim().split("/").pop();
      if (SHA256_REGEX.test(hash)) {
        entries.push({ hash, file });
      }
    }
  }
  if (entries.length === 0) return null;

  const targetLower = String(selectedApkName || "").toLowerCase();
  const exact = entries.find((e) => e.file.toLowerCase() === targetLower);
  if (exact) return { sha256: exact.hash, matchedFile: exact.file };

  const lowerCandidates = allApkNames.map((n) => String(n).toLowerCase());
  const bySibling = entries.find((e) =>
    lowerCandidates.includes(e.file.toLowerCase())
  );
  if (bySibling) return { sha256: bySibling.hash, matchedFile: bySibling.file };

  return null;
}

function formatReleasePayload(release, checksumInfo, checksumAsset) {
  if (!release || release.draft || release.prerelease) {
    return {
      status: "unavailable",
      error: "No stable production release is currently published."
    };
  }

  const assets = Array.isArray(release.assets) ? release.assets : [];
  const apk = selectApkAsset(assets, release.tag_name);
  if (!apk) {
    return {
      status: "unavailable",
      error: "The latest stable release does not include a verified Android APK asset."
    };
  }

  const versionedApk = assets.find(
    (a) =>
      isReleaseApkAsset(a) &&
      a.name.toLowerCase() !== "vesper-latest.apk"
  );

  return {
    status: "ok",
    repository: `https://github.com/${REPO_OWNER}/${REPO_NAME}`,
    release: {
      version: release.tag_name,
      name: release.name || `Vesper ${release.tag_name}`,
      publishedAt: release.published_at || null,
      releaseUrl: isTrustedGithubUrl(release.html_url)
        ? release.html_url
        : `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/tag/${encodeURIComponent(release.tag_name)}`,
      notes: typeof release.body === "string" ? release.body.trim() : "",
      apk: {
        name: apk.name,
        versionedName: versionedApk ? versionedApk.name : apk.name,
        size: Number(apk.size),
        downloadUrl: apk.browser_download_url
      },
      checksum: checksumInfo
        ? {
            algorithm: "SHA-256",
            value: checksumInfo.sha256,
            matchedFile: checksumInfo.matchedFile,
            sourceUrl: checksumAsset ? checksumAsset.browser_download_url : null
          }
        : null
    }
  };
}

async function fetchJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "vesper-downloads-portal"
  };
  const response = await fetch(url, { headers });
  return response;
}

async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");

  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ status: "error", error: "Method not allowed" });
  }

  try {
    let release = null;
    const latestResp = await fetchJson(LATEST_RELEASE_URL);

    if (latestResp.ok) {
      const data = await latestResp.json();
      if (data && !data.draft && !data.prerelease) {
        release = data;
      }
    } else if (latestResp.status !== 404) {
      return res.status(502).json({
        status: "error",
        error: `GitHub Releases API returned HTTP ${latestResp.status}.`
      });
    }

    if (!release) {
      const listResp = await fetchJson(RELEASES_LIST_URL);
      if (listResp.ok) {
        const list = await listResp.json();
        if (Array.isArray(list)) {
          release = list.find((r) => r && !r.draft && !r.prerelease) || null;
        }
      }
    }

    if (!release) {
      return res.status(200).json({
        status: "unavailable",
        error: "No stable Vesper release is currently published."
      });
    }

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const apk = selectApkAsset(assets, release.tag_name);
    const checksumAsset = findChecksumAsset(assets);
    let checksumInfo = null;

    if (apk && checksumAsset) {
      try {
        const sumResp = await fetch(checksumAsset.browser_download_url, {
          headers: { "User-Agent": "vesper-downloads-portal" }
        });
        if (sumResp.ok) {
          const sumText = await sumResp.text();
          const allApks = assets
            .filter(isReleaseApkAsset)
            .filter((a) => Number(a.size) === Number(apk.size))
            .map((a) => a.name);
          checksumInfo = parseSha256Sums(sumText, apk.name, allApks);
        }
      } catch {
        checksumInfo = null;
      }
    }

    const payload = formatReleasePayload(release, checksumInfo, checksumAsset);
    return res.status(200).json(payload);
  } catch {
    return res.status(502).json({
      status: "error",
      error: "Unable to reach GitHub Releases at the moment."
    });
  }
}

module.exports = handler;
module.exports.isTrustedGithubUrl = isTrustedGithubUrl;
module.exports.isReleaseApkAsset = isReleaseApkAsset;
module.exports.selectApkAsset = selectApkAsset;
module.exports.parseSha256Sums = parseSha256Sums;
module.exports.formatReleasePayload = formatReleasePayload;
