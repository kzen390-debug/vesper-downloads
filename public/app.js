const API_ENDPOINT = "/api/latest-release";

const els = {
  navToggle: document.getElementById("nav-toggle"),
  siteNav: document.getElementById("site-nav"),
  heroDownloadBtn: document.getElementById("hero-download-btn"),
  heroDownloadLabel: document.getElementById("hero-download-label"),
  heroMeta: document.getElementById("hero-meta"),
  platformAndroidBtn: document.getElementById("platform-android-btn"),
  releaseLoading: document.getElementById("release-loading"),
  releaseReady: document.getElementById("release-ready"),
  releaseError: document.getElementById("release-error"),
  releaseErrorTitle: document.getElementById("release-error-title"),
  releaseErrorMessage: document.getElementById("release-error-message"),
  retryBtn: document.getElementById("retry-release-btn"),
  releaseName: document.getElementById("release-name"),
  releaseMetaLine: document.getElementById("release-meta-line"),
  primaryApkBtn: document.getElementById("primary-apk-btn"),
  releaseNotesLink: document.getElementById("release-notes-link"),
  metricVersion: document.getElementById("metric-version"),
  metricDate: document.getElementById("metric-date"),
  metricSize: document.getElementById("metric-size"),
  metricFile: document.getElementById("metric-file"),
  checksumValue: document.getElementById("checksum-value"),
  checksumUnavailableNote: document.getElementById("checksum-unavailable-note"),
  checksumSourceLink: document.getElementById("checksum-source-link"),
  copyChecksumBtn: document.getElementById("copy-checksum-btn"),
  releaseNotesDrawer: document.getElementById("release-notes-drawer"),
  releaseNotesBody: document.getElementById("release-notes-body"),
  cmdUnix: document.getElementById("cmd-unix"),
  cmdWin: document.getElementById("cmd-win"),
  footerYear: document.getElementById("footer-year")
};

function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "—";
  const mb = value / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(value / 1024)} KB`;
}

function formatDate(isoString) {
  if (!isoString) return "—";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(parsed);
}

function showState(stateName) {
  els.releaseLoading.classList.toggle("hidden", stateName !== "loading");
  els.releaseReady.classList.toggle("hidden", stateName !== "ready");
  els.releaseError.classList.toggle("hidden", stateName !== "error");
}

function setDownloadLinks(url, filename) {
  const buttons = [els.heroDownloadBtn, els.primaryApkBtn, els.platformAndroidBtn];
  for (const btn of buttons) {
    if (!btn) continue;
    btn.setAttribute("href", url);
    btn.setAttribute("download", filename);
    btn.setAttribute("aria-disabled", "false");
  }
}

function resetDownloadLinks() {
  for (const btn of [els.heroDownloadBtn, els.platformAndroidBtn]) {
    if (!btn) continue;
    btn.setAttribute("href", "#download");
    btn.removeAttribute("download");
    btn.setAttribute("aria-disabled", "true");
  }
}

function renderRelease(release) {
  const version = release.version || "—";
  const formattedDate = formatDate(release.publishedAt);
  const formattedSize = formatBytes(release.apk?.size);
  const apkName = release.apk?.name || "Vesper-latest.apk";
  const downloadUrl = release.apk?.downloadUrl;

  if (!downloadUrl) {
    renderUnavailable(
      "APK asset unavailable",
      "The latest stable release does not currently include a verified Android APK."
    );
    return;
  }

  setDownloadLinks(downloadUrl, apkName);

  els.heroMeta.textContent = `${version} · ${formattedSize} · Released ${formattedDate}`;
  els.releaseName.textContent = release.name || `Vesper ${version}`;
  els.releaseMetaLine.textContent = `Direct signed Android package (${apkName})`;
  els.releaseNotesLink.setAttribute("href", release.releaseUrl);

  els.metricVersion.textContent = version;
  els.metricDate.textContent = formattedDate;
  els.metricSize.textContent = formattedSize;
  els.metricFile.textContent = apkName;

  if (els.cmdUnix) els.cmdUnix.textContent = `shasum -a 256 ${apkName}`;
  if (els.cmdWin) els.cmdWin.textContent = `Get-FileHash .\\${apkName} -Algorithm SHA256`;

  if (release.checksum && release.checksum.value) {
    els.checksumValue.textContent = release.checksum.value;
    els.checksumValue.classList.remove("hidden");
    els.checksumUnavailableNote.classList.add("hidden");
    els.copyChecksumBtn.classList.remove("hidden");
    els.copyChecksumBtn.dataset.checksum = release.checksum.value;

    if (release.checksum.sourceUrl) {
      els.checksumSourceLink.setAttribute("href", release.checksum.sourceUrl);
      els.checksumSourceLink.classList.remove("hidden");
    } else {
      els.checksumSourceLink.classList.add("hidden");
    }
  } else {
    els.checksumValue.classList.add("hidden");
    els.checksumUnavailableNote.classList.remove("hidden");
    els.copyChecksumBtn.classList.add("hidden");
    els.checksumSourceLink.classList.add("hidden");
  }

  if (release.notes) {
    els.releaseNotesBody.textContent = release.notes;
    els.releaseNotesDrawer.classList.remove("hidden");
  } else {
    els.releaseNotesDrawer.classList.add("hidden");
  }

  showState("ready");
}

function renderUnavailable(title, message) {
  resetDownloadLinks();
  els.heroMeta.textContent = title;
  els.releaseErrorTitle.textContent = title;
  els.releaseErrorMessage.textContent = message;
  showState("error");
}

async function loadLatestRelease() {
  showState("loading");
  els.heroMeta.textContent = "Checking latest stable release…";

  try {
    const response = await fetch(API_ENDPOINT, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (payload.status === "ok" && payload.release) {
      renderRelease(payload.release);
      return;
    }

    renderUnavailable(
      "No stable release available",
      payload.error || "No stable Android release was returned by GitHub Releases."
    );
  } catch {
    renderUnavailable(
      "Unable to reach release service",
      "GitHub Releases metadata could not be loaded right now. You can retry or open GitHub Releases directly."
    );
  }
}

function initNavigation() {
  if (!els.navToggle || !els.siteNav) return;

  els.navToggle.addEventListener("click", () => {
    const isOpen = els.siteNav.classList.toggle("open");
    els.navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  els.siteNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      els.siteNav.classList.remove("open");
      els.navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

function initChecksumCopy() {
  if (!els.copyChecksumBtn) return;
  els.copyChecksumBtn.addEventListener("click", async () => {
    const value = els.copyChecksumBtn.dataset.checksum;
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      els.copyChecksumBtn.textContent = "Copied";
      setTimeout(() => {
        els.copyChecksumBtn.textContent = "Copy";
      }, 1800);
    } catch {
      els.copyChecksumBtn.textContent = "Copy failed";
      setTimeout(() => {
        els.copyChecksumBtn.textContent = "Copy";
      }, 1800);
    }
  });
}

if (els.footerYear) {
  els.footerYear.textContent = String(new Date().getFullYear());
}

if (els.retryBtn) {
  els.retryBtn.addEventListener("click", loadLatestRelease);
}

initNavigation();
initChecksumCopy();
loadLatestRelease();
