const API_ENDPOINT = "/api/latest-release";

const els = {
  navToggle: document.getElementById("nav-toggle"),
  siteNav: document.getElementById("site-nav"),
  heroDownloadBtn: document.getElementById("hero-download-btn"),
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
  metricVersion: document.getElementById("metric-version"),
  metricDate: document.getElementById("metric-date"),
  metricSize: document.getElementById("metric-size"),
  metricDownloads: document.getElementById("metric-downloads"),
  metricFile: document.getElementById("metric-file"),
  footerYear: document.getElementById("footer-year")
};

function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "—";
  const mb = value / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(value / 1024)} KB`;
}

function formatDownloads(count) {
  const value = Number(count);
  if (!Number.isFinite(value) || value < 0) return "—";
  return new Intl.NumberFormat("en-US").format(Math.floor(value));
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
      "APK currently unavailable",
      "The latest stable release does not currently include an Android APK."
    );
    return;
  }

  setDownloadLinks("/api/download?h=1", apkName);

  const totalDownloads = release.downloads?.total;
  const formattedDownloads = formatDownloads(totalDownloads);
  const downloadsSummary =
    typeof totalDownloads === "number" && Number.isFinite(totalDownloads)
      ? ` · ${formattedDownloads} ${totalDownloads === 1 ? "download" : "downloads"}`
      : "";

  els.heroMeta.textContent = `${version} · ${formattedSize}${downloadsSummary} · Released ${formattedDate}`;
  els.releaseName.textContent = release.name || `Vesper ${version}`;
  els.releaseMetaLine.textContent = `Direct signed Android package (${apkName})`;

  els.metricVersion.textContent = version;
  els.metricDate.textContent = formattedDate;
  els.metricSize.textContent = formattedSize;
  if (els.metricDownloads) {
    els.metricDownloads.textContent = formattedDownloads;
  }
  els.metricFile.textContent = apkName;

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
      payload.error || "No stable Android release is currently available."
    );
  } catch {
    renderUnavailable(
      "Unable to load release info",
      "Release information could not be loaded right now. Please try again in a moment."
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

if (els.footerYear) {
  els.footerYear.textContent = String(new Date().getFullYear());
}

if (els.retryBtn) {
  els.retryBtn.addEventListener("click", loadLatestRelease);
}

initNavigation();
loadLatestRelease();


// Full-Screen Donation QR Lightbox
(function initQrLightbox() {
  const lightbox = document.getElementById("qr-lightbox");
  if (!lightbox) return;
  const openBtns = document.querySelectorAll("[data-open-qr-fullscreen]");
  const closeBtn = document.getElementById("qr-lightbox-close");
  const doneBtn = document.getElementById("qr-lightbox-done");

  const open = () => {
    lightbox.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  };
  const close = () => {
    lightbox.classList.add("hidden");
    document.body.style.overflow = "";
  };

  openBtns.forEach((btn) => btn.addEventListener("click", open));
  if (closeBtn) closeBtn.addEventListener("click", close);
  if (doneBtn) doneBtn.addEventListener("click", close);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lightbox.classList.contains("hidden")) close();
  });
})();
