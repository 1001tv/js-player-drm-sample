# DRM Sample – Video.js + dash.js (EZDRM)  
**Safari:** HLS + FairPlay | **Chrome/Edge/Firefox:** DASH + Widevine (PlayReady optional)

This repo is a **minimal partner handoff** to play your live/linear or VOD stream with DRM using **Video.js** for UI, **dash.js** for EME on DASH, and **videojs-contrib-eme** for FairPlay on HLS.

---

## 🚀 Quick Start (zero build)

1) Put these two files in a folder:  
   • `index.html` (page that loads Video.js + plugins via CDN and mounts the player)  
   • `app.js` (the JavaScript with your configuration)

2) Open a local static server (any will do):

**Python**
```bash
# choose one:
python3 -m http.server 9000
# or
python -m SimpleHTTPServer 9000
```

**Node**
```bash
# install once
npm i -g http-server
# run
http-server -p 9000 --cors
```

3) Go to `http://127.0.0.1:9000` and click play.  
   - On **Safari**, it will use **HLS + FairPlay**.  
   - On **Chrome/Edge/Firefox**, it will use **DASH + Widevine**.

> **Tip:** For local testing, allow `http://127.0.0.1:9000` (and/or `http://localhost:9000`) in your CORS settings on the **CDN** and **license servers**.

---

## 📦 Optional: tiny “build”

If you want a package.json with a dev server:

```json
{
  "name": "drm-videojs-sample",
  "private": true,
  "scripts": {
    "dev": "http-server -p 9000 --cors"
  },
  "devDependencies": {
    "http-server": "^14.1.1"
  }
}
```

```bash
npm install
npm run dev
```

---

## 🔧 Configure the sample

Open `app.js` and edit the **CONFIG** section at the top:

```js
// EZDRM
const EZDRM_PX    = 'YOUR_PX';   // 6-char pX from EZDRM (last 6 of Profile ID)
const EZDRM_TOKEN = '';          // optional short-lived token/JWT from your auth server

// Media
const HLS_SRC  = 'https://.../oe-hls/index.m3u8';
const DASH_SRC = 'https://.../oe-dash/index.mpd';

// FairPlay
const FAIRPLAY_CERT_URL    = 'https://yourcdn.example.com/fps/fairplay.cer';
const FAIRPLAY_LICENSE_URL = `https://fps.ezdrm.com/api/licenses/auth?px=${EZDRM_PX}`;

// Widevine (PlayReady optional)
const WIDEVINE_LICENSE_URL  = `https://widevine-dash.ezdrm.com/proxy?pX=${EZDRM_PX}`;
// const PLAYREADY_LICENSE_URL = `https://playready.ezdrm.com/cency/preauth.aspx?pX=${EZDRM_PX}`;
```

If your EZDRM account expects a param **other** than `CustomData` (e.g., `token`), change it in `appendToken()` inside `app.js`.

---

## 🧠 How it works (high level)

```mermaid
flowchart LR
  A[Browser] -->|User hits Play| B{Is Safari?}
  B -->|Yes| C[Video.js + VHS (HLS)]
  C --> D[videojs-contrib-eme (FairPlay)]
  D --> E[EME API]
  E --> F[FairPlay CDM]
  F -->|challenge| G[FairPlay License Server (EZDRM)]
  G -->|license| F -->|keys| H[Play]

  B -->|No| I[Video.js + contrib-dash (DASH)]
  I --> J[dash.js]
  J --> E2[EME API]
  E2 --> F2[Widevine CDM]
  F2 -->|challenge| K[Widevine License Server (EZDRM)]
  K -->|license| F2 -->|keys| H
```

- **Safari** path: Video.js + `videojs-contrib-eme` requests **FairPlay** keys for **HLS**.  
- **Chromium/Edge/Firefox** path: `dash.js` handles **DASH** playback **and** EME, posts the challenge to **Widevine**.

---

## ✅ Packaging / Platform settings

**Packager / Origin (e.g., AWS MediaPackage v2)**  
- **HLS endpoint:** **CBCS** + **FairPlay**  
- **DASH endpoint:** **CENC (CTR)** + **Widevine** (+ PlayReady optional)  
- Provide at least one **AVC (H.264)** video representation for DASH. (HEVC alone won’t play on most Chromium builds.)

**CDN / CORS**
- **MPD/Segments** (GET/HEAD/OPTIONS):  
  - `Access-Control-Allow-Origin: <your-site(s)>` (or `*` when no credentials)  
  - `Access-Control-Allow-Methods: GET, HEAD, OPTIONS`  
  - `Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges`
- **License servers** (POST/OPTIONS):  
  - `Access-Control-Allow-Origin: <your-site(s)>` (exact origin if credentials are used)  
  - `Access-Control-Allow-Methods: POST, OPTIONS`  
  - `Access-Control-Allow-Headers: Authorization, Content-Type, Origin`  
  - If using cookies: also `Access-Control-Allow-Credentials: true` and avoid `*`

**Quick CORS probe**
```bash
# MPD/segment
curl -i 'https://yourcdn/.../index.mpd' -H 'Origin: http://127.0.0.1:9000'

# License preflight
curl -i -X OPTIONS 'https://widevine-dash.ezdrm.com/proxy?pX=YOUR_PX' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: authorization,content-type' \
  -H 'Origin: http://127.0.0.1:9000'
```

---

## 🧩 Files

- `index.html` – loads Video.js + plugins via CDN, mounts the `<video>` element, shows simple status UI.
- `app.js` – all logic:
  - Detects Safari vs others.
  - **Safari:** configures FairPlay via `videojs-contrib-eme`.
  - **Non-Safari:** wires **dash.js** `setProtectionData(...)` so Widevine POST is sent.
  - Provides `appendToken()` to attach `CustomData=<token>` (and adds `Authorization` header if you set `EZDRM_TOKEN`).

**CDN scripts to include in `index.html` (example):**
```html
<link href="https://unpkg.com/video.js@8/dist/video-js.css" rel="stylesheet" />
<script src="https://unpkg.com/video.js@8/dist/video.min.js"></script>
<script src="https://unpkg.com/videojs-contrib-eme@3/dist/videojs-contrib-eme.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dashjs@4/dist/dash.all.min.js"></script>
<script src="https://unpkg.com/videojs-contrib-dash@5/dist/videojs-dash.min.js"></script>

<!-- your app -->
<script src="./app.js"></script>
```

---

## 🧪 Troubleshooting

1) **No license POST** shows up:  
   You’re likely in the DASH path and the player didn’t wire EME → ensure `dash.js` `setProtectionData(...)` runs.  
   Check console: if you see `DRM: No license server URL specified!`, the protection data wasn’t applied. The sample listens to multiple plugin events to set it.

2) **EME error: Unsupported keySystem or supportedConfigurations**  
   Usually a **codec string** mismatch. Your MPD codecs (example) are:
   - `avc1.64002A`, `avc1.640029`, `avc1.640028`, `avc1.64001E` and audio `mp4a.40.2`.
   The sample declares those in `WV_VIDEO_CTS` and `WV_AUDIO_CT` and passes them into EME as capabilities.

3) **Widevine POST is 403**  
   Token/auth mismatch. Set `EZDRM_TOKEN` and confirm the parameter name (`CustomData` vs `token`) and **CORS** allow-list.

4) **Plays on Bitmovin demo, not here**  
   Bitmovin internally sets exact EME configs; this sample now does the same via `dash.js`. If still diverging, compare request headers and the license URL params.

5) **Debug like a pro**  
   - **Network** tab → watch for license POST, CORS errors.  
   - **Console** → EME logs from the sample (`KEY_MESSAGE`, `LICENSE_REQUEST_COMPLETE`).  
   - **`chrome://media-internals`** → shows EME config rejections and track/codec decisions.

---

## 📉 Known limitations (this sample)

- **No offline/persistent licenses** (session is temporary).
- **No HEVC on Chromium** path; ensure at least one **AVC** rep for DASH.
- **Single-audio example** (extend easily—add more audio AdaptationSets; the player will select defaults).
- **No subtitles wired** (can be added via DASH TTML/WebVTT and HLS sidecar).
- **Live DVR window** is whatever the origin provides; this sample doesn’t control timeline UI beyond Video.js defaults.
- DRM prevents raw segment reuse but **cannot prevent screen recording**.

---

## 🔐 Tokenization patterns

- Many EZDRM setups expect both:
  - Query parameter (e.g., `?CustomData=<token>`) **and**
  - `Authorization: Bearer <token>` header.
- Update `appendToken()` if you need a different param name.

---

## 🧭 Browser support (baseline)

| Browser             | Protocol | DRM       | Notes                              |
|---------------------|----------|-----------|------------------------------------|
| Safari (mac/iOS)    | HLS      | FairPlay  | Requires `.cer`, CBCS on HLS       |
| Chrome/Edge/Firefox | DASH     | Widevine  | Use **CENC/CTR** + AVC             |
| Edge (Windows)      | DASH     | PlayReady | Optional; can enable alongside WV  |

---

## 🗺️ Control flow (at runtime)

```mermaid
sequenceDiagram
  participant User
  participant VideoJS as Video.js
  participant ContribDash as videojs-contrib-dash
  participant Dash as dash.js
  participant EME as EME API
  participant CDM as Widevine/FairPlay CDM
  participant LSRV as EZDRM License Srv

  User->>VideoJS: Click Play
  alt Safari
    VideoJS->>EME: requestMediaKeySystemAccess(FairPlay)
    EME->>CDM: Create session
    CDM->>VideoJS: message (SPC)
    VideoJS->>LSRV: POST license (with token)
    LSRV-->>VideoJS: CKC / license
    VideoJS->>CDM: update session
    CDM-->>VideoJS: keys usable
    VideoJS-->>User: Playback
  else Chromium/Edge/Firefox
    VideoJS->>ContribDash: init tech
    ContribDash->>Dash: init player
    Dash->>Dash: setProtectionData (serverURL, caps)
    Dash->>EME: requestMediaKeySystemAccess(Widevine)
    EME->>CDM: Create session
    CDM->>Dash: message (license challenge)
    Dash->>LSRV: POST license (with token)
    LSRV-->>Dash: license
    Dash->>CDM: update session
    CDM-->>Dash: keys usable
    Dash-->>User: Playback
  end
```

---

## ✅ Partner handoff checklist

- [ ] Provide **HLS (CBCS/FairPlay)** and **DASH (CENC/CTR/Widevine)** URLs for the same content.  
- [ ] Share your **EZDRM pX** and a **test token** (+ expected param name).  
- [ ] Allow partner domains in **CORS** for CDN and license origins.  
- [ ] Include your **FairPlay .cer** hosted on HTTPS.  
- [ ] Confirm at least one **AVC** representation in DASH MPD.  
- [ ] Include this README and the two files (`index.html`, `app.js`).
