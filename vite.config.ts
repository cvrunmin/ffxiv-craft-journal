import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Deliberately no Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy
// headers: the wasm core is built single-threaded (no SharedArrayBuffer), which
// is what allows this app to be hosted on GitHub Pages.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
