const REPO_OWNER = "kzen390-debug";
const REPO_NAME = "vesper";
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const RELEASES_LIST_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=100`;
const TRUSTED_DOWNLOAD_HOST = "github.com";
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

function countReleaseApkDownloads(release) {
  if (!release || release.draft || release.prerelease || !Array.isArray(release.assets)) {
    return 0;
  }
  const latestAlias = release.assets.find(
    (asset) => isReleaseApkAsset(asset) && asset.name.toLowerCase() === "vesper-latest.apk"
  );
  if (latestAlias) {
    const count = Number(latestAlias.download_count);
    return Number.isFinite(count) && count > 0 ? count : 0;
  }
  return 0;
}

function countTotalApkDownloads(releases) {
  if (!Array.isArray(releases)) return 0;
  return releases.reduce((sum, rel) => sum + countReleaseApkDownloads(rel), 0);
}

function formatReleasePayload(release, totalDownloads = null) {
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

  const latestDownloads = countReleaseApkDownloads(release);
  const resolvedTotal =
    typeof totalDownloads === "number" && Number.isFinite(totalDownloads) && totalDownloads >= latestDownloads
      ? totalDownloads
      : latestDownloads;

  return {
    status: "ok",
    release: {
      version: release.tag_name,
      name: release.name || `Vesper ${release.tag_name}`,
      publishedAt: release.published_at || null,
      downloads: {
        total: resolvedTotal,
        latest: latestDownloads
      },
      apk: {
        name: apk.name,
        versionedName: versionedApk ? versionedApk.name : apk.name,
        size: Number(apk.size),
        downloadUrl: apk.browser_download_url
      }
    }
  };
}

async function fetchJson(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "vesper-downloads-portal"
  };
  return fetch(url, { headers });
}

async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");

  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ status: "error", error: "Method not allowed" });
  }

  try {
    const [latestResp, listResp] = await Promise.all([
      fetchJson(LATEST_RELEASE_URL),
      fetchJson(RELEASES_LIST_URL).catch(() => null)
    ]);

    let release = null;
    if (latestResp.ok) {
      const data = await latestResp.json();
      if (data && !data.draft && !data.prerelease) {
        release = data;
      }
    } else if (latestResp.status !== 404) {
      return res.status(502).json({
        status: "error",
        error: "Unable to retrieve release information right now."
      });
    }

    let releasesList = null;
    if (listResp && listResp.ok) {
      const parsedList = await listResp.json();
      if (Array.isArray(parsedList)) {
        releasesList = parsedList;
      }
    }

    if (!release && releasesList) {
      release = releasesList.find((r) => r && !r.draft && !r.prerelease) || null;
    }

    if (!release) {
      return res.status(200).json({
        status: "unavailable",
        error: "No stable Vesper release is currently published."
      });
    }

    const totalDownloads = releasesList ? countTotalApkDownloads(releasesList) : null;
    const payload = formatReleasePayload(release, totalDownloads);
    return res.status(200).json(payload);
  } catch {
    return res.status(502).json({
      status: "error",
      error: "Unable to retrieve release information right now."
    });
  }
}

module.exports = handler;
module.exports.isTrustedGithubUrl = isTrustedGithubUrl;
module.exports.isReleaseApkAsset = isReleaseApkAsset;
module.exports.selectApkAsset = selectApkAsset;
module.exports.countReleaseApkDownloads = countReleaseApkDownloads;
module.exports.countTotalApkDownloads = countTotalApkDownloads;
module.exports.formatReleasePayload = formatReleasePayload;
