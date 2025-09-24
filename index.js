/**
 * Player Sample – Video.js + dash.js
 * Safari: HLS + FairPlay (videojs-contrib-eme)
 * Chrome/Edge/Firefox: DASH + Widevine (dash.js protectionData)
 */

// ---------------------- CONFIG ----------------------
const WV_VIDEO_CTS = [
  'video/mp4; codecs="avc1.64002A"', // 1080p
  'video/mp4; codecs="avc1.640029"', // 720p
  'video/mp4; codecs="avc1.640028"', // 540p
  'video/mp4; codecs="avc1.64001E"', // 360p/240p
];
const WV_AUDIO_CT = 'audio/mp4; codecs="mp4a.40.2"';

const EZDRM_PX_WV = "09F79F"; // Widevine profile pX
const EZDRM_PX_PR = "6C328E"; // PlayReady profile pX (often same as WV if combined PR+WV profile)
const EZDRM_PX_FP = "D16B27"; // FairPlay profile pX
const EZDRM_TOKEN = ""; // optional short-lived token/JWT

const WIDEVINE_LICENSE_URL = `https://widevine-dash.ezdrm.com/proxy?pX=${EZDRM_PX_WV}`;
const PLAYREADY_LICENSE_URL = `https://playready.ezdrm.com/cency/preauth.aspx?pX=${EZDRM_PX_PR}`;
const FAIRPLAY_LICENSE_URL = `https://fps.ezdrm.com/api/licenses/auth?pX=${EZDRM_PX_FP}`;

const HLS_SRC =
  "https://1001live.akamaized.net/out/v1/live-channel1-cg/live-channel1-ch/oe-hls/index.m3u8";
const DASH_SRC =
  "https://1001live.akamaized.net/out/v1/live-channel1-cg/live-channel1-ch/oe-dash/index.mpd";

// FairPlay (.cer must be hosted by you)
const FAIRPLAY_CERT_URL =
  "https://d3kf5r1oxqxaz9.cloudfront.net/certificates/fairplay.der";

const COMMON_HEADERS = EZDRM_TOKEN
  ? { Authorization: `Bearer ${EZDRM_TOKEN}` }
  : {};
const CERT_HEADERS = {};
const WITH_CREDENTIALS = false;

const AUTOPLAY = false;
const MUTED = false;
// ----------------------------------------------------

const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
const statusEl = document.getElementById("status");
const modeEl = document.getElementById("mode");
function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("danger", isError);
}
function appendToken(url) {
  if (!EZDRM_TOKEN) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}CustomData=${encodeURIComponent(EZDRM_TOKEN)}`;
}

// Init Video.js
const player = videojs("drmPlayer", {
  controls: true,
  autoplay: AUTOPLAY,
  muted: MUTED,
  preload: "auto",
  html5: { vhs: { withCredentials: false } },
});

// We keep EME plugin for the FairPlay (HLS) path
player.eme();

// Log player errors
player.on("error", () => {
  const err = player.error();
  if (err) setStatus(`Error ${err.code}: ${err.message}`, true);
});

// ---------- SAFARI: HLS + FAIRPLAY ----------
if (isSafari) {
  modeEl.textContent = "Safari → HLS + FairPlay";

  // Extract "skd://..." from initData (handles UTF-16BE/LE/ASCII)
  function extractSkdFromInitData(initData) {
    if (typeof initData === "string") return initData;
    let u8 = null;
    if (initData instanceof ArrayBuffer) u8 = new Uint8Array(initData);
    else if (ArrayBuffer.isView(initData))
      u8 = new Uint8Array(
        initData.buffer,
        initData.byteOffset,
        initData.byteLength
      );
    if (!u8) return "";

    // ASCII scan
    const ascii = Array.from(u8)
      .filter((b) => b >= 0x20 && b <= 0x7e)
      .map((b) => String.fromCharCode(b))
      .join("");
    let m = ascii.match(/skd:\/\/[A-Za-z0-9\-:.?/&=_%]+/);
    if (m) return m[0];

    // UTF-16BE
    if (u8.length >= 6) {
      const beChars = [];
      for (let i = 0; i + 1 < u8.length; i += 2)
        beChars.push(String.fromCharCode((u8[i] << 8) | u8[i + 1]));
      const be = beChars.join("").replace(/\u0000/g, "");
      m = be.match(/skd:\/\/[A-Za-z0-9\-:.?/&=_%]+/);
      if (m) return m[0];
    }

    // UTF-16LE
    if (u8.length >= 6) {
      const leChars = [];
      for (let i = 0; i + 1 < u8.length; i += 2)
        leChars.push(String.fromCharCode((u8[i + 1] << 8) | u8[i]));
      const le = leChars.join("").replace(/\u0000/g, "");
      m = le.match(/skd:\/\/[A-Za-z0-9\-:.?/&=_%]+/);
      if (m) return m[0];
    }

    return "";
  }

  // Your master: skd://<uuid-with-dashes>:<uuid-without-dashes>
  function getDashedAndUndashedIds(skd) {
    const body = skd.startsWith("skd://") ? skd.slice(6) : skd;
    const [lhs, rhs] = body.split(":");
    const dashed =
      lhs && /^[0-9a-fA-F-]{36}$/.test(lhs) ? lhs.toLowerCase() : "";
    const undashed =
      rhs && /^[0-9a-fA-F]{32}$/.test(rhs) ? rhs.toLowerCase() : "";
    return { dashed, undashed };
  }

  // Append your token as a query param (change 'CustomData' to 'token' if your tenant expects that)
  function addTokenQS(url) {
    if (!EZDRM_TOKEN) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}CustomData=${encodeURIComponent(EZDRM_TOKEN)}`;
  }

  // >>> Set your FairPlay pX here if using the profile-auth endpoint <<<
  const EZDRM_PX_FP =
    typeof EZDRM_PX_FP !== "undefined" ? EZDRM_PX_FP : "YOUR_FP_PX";

  const certUrl = `${FAIRPLAY_CERT_URL}${
    FAIRPLAY_CERT_URL.includes("?") ? "&" : "?"
  }cb=${Date.now()}`;

  player.src({
    src: HLS_SRC,
    type: "application/x-mpegURL",
    keySystems: {
      "com.apple.fps.1_0": {
        getCertificate: function (_opts, cb) {
          fetch(certUrl, { cache: "no-store" })
            .then((r) => {
              if (!r.ok) throw new Error(`Cert ${r.status}`);
              return r.arrayBuffer();
            })
            .then((buf) => {
              console.log("[FPS] Cert OK bytes:", buf.byteLength);
              cb(null, new Uint8Array(buf));
            })
            .catch((err) => {
              console.error("[FPS] Cert fetch failed:", err);
              cb(err);
            });
        },

        getContentId: function (_opts, initData) {
          const skd = extractSkdFromInitData(initData);
          console.log("[FPS] initData → skd:", skd || "(none)");
          const { dashed, undashed } = getDashedAndUndashedIds(skd);
          const cid = dashed || undashed || skd;
          console.log("[FPS] contentId (derived):", cid || "(empty)");
          return cid;
        },

        // Try asset-based (dashed → undashed), then profile-based auth?pX
        getLicense: async function (_opts, contentId, spc, cb) {
          try {
            if (!contentId) throw new Error("Empty Content-ID");
            const { dashed, undashed } = getDashedAndUndashedIds(
              String(contentId)
            );

            const attempts = [
              dashed
                ? addTokenQS(
                    `https://fps.ezdrm.com/api/licenses/${encodeURIComponent(
                      dashed
                    )}`
                  )
                : null,
              undashed
                ? addTokenQS(`https://fps.ezdrm.com/api/licenses/${undashed}`)
                : null,
              EZDRM_PX_FP && EZDRM_PX_FP !== "YOUR_FP_PX"
                ? addTokenQS(
                    `https://fps.ezdrm.com/api/licenses/auth?pX=${encodeURIComponent(
                      EZDRM_PX_FP
                    )}`
                  )
                : null,
            ].filter(Boolean);

            let lastErr = null;
            for (const url of attempts) {
              try {
                const resp = await fetch(url, {
                  method: "POST",
                  headers: { "Content-Type": "application/octet-stream" }, // keep CORS-friendly
                  body: spc,
                });
                const ab = await resp.arrayBuffer();
                const bytes = ab.byteLength;
                console.log(
                  `[FPS] POST ${url} -> ${resp.status}, bytes=${bytes}`
                );
                if (resp.ok && bytes > 0) {
                  cb(null, new Uint8Array(ab));
                  return;
                }
                lastErr = new Error(`CKC empty or bad status (${resp.status})`);
              } catch (e) {
                lastErr = e;
              }
            }

            throw lastErr || new Error("All license attempts failed");
          } catch (err) {
            console.error("[FPS] License failed:", err);
            cb(err);
          }
        },

        withCredentials: false,
      },
    },
  });

  try {
    const videoEl = player.tech(true).el();
    videoEl.addEventListener("encrypted", (e) => {
      console.log(
        "[FPS] 'encrypted' event:",
        e && e.initDataType,
        e && e.initData && e.initData.byteLength
      );
    });
  } catch {}

  setStatus("Ready. Click play.");
}

// ---------- CHROME/EDGE/FIREFOX: DASH + WIDEVINE ----------
else {
  modeEl.textContent = "Chromium/Edge/Firefox → DASH + Widevine";

  // Set DASH source first (so dash.js is instantiated)
  player.src({ src: DASH_SRC, type: "application/dash+xml" });

  // Build capabilities matching your MPD
  const videoCapabilities = WV_VIDEO_CTS.filter(
    (ct) => window.MediaSource && MediaSource.isTypeSupported(ct)
  ).map((ct) => ({ contentType: ct, encryptionScheme: "cenc" }));
  const audioCapabilities = [
    { contentType: WV_AUDIO_CT, encryptionScheme: "cenc" },
  ];

  const headers = { ...COMMON_HEADERS };
  const widevineUrl = appendToken(WIDEVINE_LICENSE_URL);

  // Configure DRM via the dash.js instance exposed by the plugin.
  // Different plugin versions expose different hooks; we wire all common ones.

  function configureDashProtection(dash) {
    if (!dash || !dash.setProtectionData) return;
    dash.setProtectionData({
      "com.widevine.alpha": {
        serverURL: widevineUrl,
        httpRequestHeaders: headers,
        withCredentials: WITH_CREDENTIALS,
        initDataTypes: ["cenc"],
        videoCapabilities,
        audioCapabilities,
      },
      "com.microsoft.playready": {
        serverURL: appendToken(PLAYREADY_LICENSE_URL),
        httpRequestHeaders: { ...COMMON_HEADERS },
        withCredentials: WITH_CREDENTIALS,
        videoCapabilities,
        audioCapabilities,
      },
    });
    console.log("[DRM] dash.js protectionData set (Widevine).");
  }

  // 1) Newer contrib-dash: fires 'dashjs-setup' on the tech with { mediaPlayer }
  const tech = player.tech && player.tech();
  if (tech && tech.on) {
    tech.one("dashjs-setup", function (_, data) {
      const dash = data && (data.mediaPlayer || data);
      configureDashProtection(dash);
    });
  }

  // 2) Some builds also fire 'vjs-dashjs-ready' on the player (exposes player.dashjs)
  player.one("vjs-dashjs-ready", function () {
    const dash =
      player.dashjs ||
      (player.dash && (player.dash.mediaPlayer || player.dash));
    configureDashProtection(dash);
  });

  // 3) Last-ditch: try a delayed grab (in case events raced)
  setTimeout(function () {
    const dash =
      player.dashjs ||
      (player.dash && (player.dash.mediaPlayer || player.dash));
    configureDashProtection(dash);
  }, 800);

  // Optional: log some dash.js DRM events if available
  player.on("vjs-dashjs-ready", function () {
    const dash = player.dashjs;
    if (!dash || !dash.on) return;
    dash.on(dashjs.MediaPlayer.events.KEY_SYSTEM_SELECTED, (e) =>
      console.log("EME KeySystem:", e)
    );
    dash.on(dashjs.MediaPlayer.events.KEY_MESSAGE, (e) =>
      console.log("WV message →", e)
    );
    dash.on(dashjs.MediaPlayer.events.LICENSE_REQUEST_COMPLETE, (e) =>
      console.log("License done:", e)
    );
  });

  setStatus("Ready. Click play.");
}

// Expose for console debugging
window.vjs = player;
