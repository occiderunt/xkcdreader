# xkcd reader


<p align="center">
  <img src="assets/screenshot.png" alt="Project screenshot" width="500">
</p>


A warm, distraction-free desktop reader for [xkcd](https://xkcd.com), built with **Tauri v2**, **React 19**, and **TypeScript**. It opens on the latest comic, lets you jump to any issue by number, shows the hidden alt text, and keeps a local library of saved comics and reading history.

The interface is built around pastel sky blue `#73C5F5` and apricot `#F5A373`, set against warm paper and dark ink.

THE LOGO IS NOT AI GENERATED, RATHER IT IS SIMPLE VECTOR ART.

## Features

- **Latest comic** — loads `https://xkcd.com/info.0.json` on launch.
- **Any specific comic** — enter an issue number to fetch `https://xkcd.com/<comic_id>/info.0.json`.
- **Browse and discover** — previous / next issue buttons, a random issue button, and a “Back to latest” shortcut.
- **Keyboard friendly** — `←` / `→` browse, `R` random, `L` latest, `B` save, `E` explain, `Esc` closes zoom or the mobile drawer.
- **Full-size zoom** — click any comic to open a focused lightbox with the drawing and alt text.
- **Local library** — bookmark comics and keep a reading history; both persist in `localStorage`.
- **Thoughtful details** — inline validation for missing #404 and out-of-range issues, loading skeletons, friendly error states with retry, image retry, toast feedback, focus handling in the mobile drawer, and reduced-motion support.
- **Missing #404 handling** — form validation explains the gap, and previous/next navigation skips over #404 automatically.

## How it works

| Action | Request | Where it lives |
| --- | --- | --- |
| Latest comic | `GET https://xkcd.com/info.0.json` | `fetch_latest_comic` Tauri command |
| Specific comic | `GET https://xkcd.com/<comic_id>/info.0.json` | `fetch_comic(id)` Tauri command |
| Comic drawing | `GET <img url from metadata>` | `fetch_image(url)` Tauri command |

Inside Tauri, all network requests go through Rust (`reqwest` + `rustls`):

1. **No CORS issues.** xkcd’s JSON endpoints do not send CORS headers, so the webview never calls them directly.
2. **Reliable images.** Drawings are downloaded by Rust, validated to be HTTPS images hosted on `xkcd.com` / `*.xkcd.com`, and returned to the UI as base64 data URLs. Images are cached in memory per session.
3. **Scoped fetching.** Image URLs are host-checked and redirects may only stay within the xkcd.com family, so the backend cannot be used as an open proxy.
4. **Helpful errors.** Failures are returned as `{ kind, message }` so the UI can distinguish missing issues, network problems, and server errors.

When the frontend is previewed in a regular browser with `npm run dev`, it falls back to fetching through Vite’s `/xkcd-api` proxy and loads images directly.

## Getting started

### Prerequisites

- Node.js 20.19+ (or 22.12+) and npm
- Rust 1.92+ and Cargo (Tauri 2.13’s current minimum)
- The [Tauri v2 system prerequisites](https://v2.tauri.app/start/prerequisites/) for your operating system

### Development

```bash
npm install
npm run tauri dev
```

To preview just the interface in a browser:

```bash
npm run dev
# http://127.0.0.1:1420
```

### Production build

```bash
npm run tauri build
```

The bundled app is written to `src-tauri/target/release/bundle/`.

## Tests and checks

```bash
# Type-check and build the frontend
npm run build

# Rust unit tests
cargo test --manifest-path src-tauri/Cargo.toml

# Rust unit tests plus live xkcd.com checks (latest, #614, #404, images)
cargo test --manifest-path src-tauri/Cargo.toml -- --include-ignored
```

## Project layout

```text
.
├── index.html
├── src/
│   ├── App.tsx                 # Reader state, routing, keyboard shortcuts, toasts
│   ├── components/
│   │   ├── BrandMark.tsx       # Inline SVG logo
│   │   ├── ComicCard.tsx       # Title, drawing, alt text, links
│   │   ├── Lightbox.tsx        # Full-size viewer
│   │   ├── Pager.tsx           # Previous / next / back to latest
│   │   ├── Sidebar.tsx         # Navigation, jump form, saved + recent lists
│   │   └── States.tsx          # Loading skeleton and error state
│   ├── hooks/useStoredList.ts  # localStorage-backed lists
│   ├── lib/api.ts              # Tauri invoke calls + browser fallback
│   ├── lib/format.ts           # Dates, links, #404-safe stepping, random picker
│   ├── styles.css              # Design tokens, layout, animations, responsive rules
│   └── types.ts
├── src-tauri/
│   ├── src/lib.rs              # HTTP client, Tauri commands, unit + live tests
│   ├── src/main.rs
│   ├── capabilities/default.json
│   ├── icons/                  # Generated app icons
│   └── tauri.conf.json
├── package.json
└── vite.config.ts
```

## Notes

- Bookmarks and history stay on this device in `localStorage`; nothing is sent anywhere except requests to xkcd.com (and Explain xkcd when you open that link).
- External links open in your default browser through Tauri’s opener plugin.
- Comics are © Randall Munroe. This is an unofficial reader, not affiliated with xkcd.
