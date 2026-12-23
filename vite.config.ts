import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Vite proxy is only used when previewing the UI in a regular browser.
// Inside Tauri, all xkcd requests are made by the Rust backend instead.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: "127.0.0.1",
    watch: {
      // Rust build artifacts (including codegen assets inside target/) should
      // not trigger page reloads while `tauri dev` is compiling.
      ignored: ["**/src-tauri/**"],
    },
    proxy: {
      "/xkcd-api": {
        target: "https://xkcd.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/xkcd-api/, ""),
      },
    },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari15",
    minify: !process.env.TAURI_ENV_DEBUG,
    sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
  },
});
