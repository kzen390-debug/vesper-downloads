const latestHandler = require("./latest-release");

const REPO_OWNER = "kzen390-debug";
const REPO_NAME = "vesper";
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const BOT_UA_PATTERN = /(bot|crawler|spider|slurp|curl|wget|python-requests|python-urllib|scrapy|headless|lighthouse|bingpreview|facebookexternalhit|bytespider|ahrefs|semrush|gptbot|claudebot|mj12bot|yandex|baidu|go-http-client|java\/|okhttp|axios|node-fetch)/i;

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method && req.method !== "GET") {
    return res.status(405).json({ status: "error", error: "Method not allowed" });
  }

  const ua = String(req.headers["user-agent"] || "");
  const isHumanClick = String(req.query?.h || "") === "1";

  if (!ua || BOT_UA_PATTERN.test(ua) || !isHumanClick) {
    return res.status(403).json({
      status: "blocked",
      error: "Please use the Download button on the Vesper website."
    });
  }

  try {
    const resp = await fetch(LATEST_RELEASE_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "vesper-downloads-portal"
      }
    });
    if (!resp.ok) {
      return res.status(502).json({ status: "error", error: "Release unavailable" });
    }
    const release = await resp.json();
    const apk = latestHandler.selectApkAsset(release.assets || [], release.tag_name);
    if (!apk || !latestHandler.isTrustedGithubUrl(apk.browser_download_url)) {
      return res.status(404).json({ status: "unavailable", error: "APK asset not found" });
    }
    res.setHeader("Location", apk.browser_download_url);
    return res.status(302).end();
  } catch {
    return res.status(502).json({ status: "error", error: "Unable to resolve APK download" });
  }
};
