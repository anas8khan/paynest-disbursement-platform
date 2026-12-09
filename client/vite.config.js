import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base + HashRouter, so the build works on GitHub Pages (or any static host) without server rewrites.
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|cookie|set-cookie-parser)[\\/]/, priority: 2 },
            { name: "charts", test: /node_modules[\\/](recharts|d3-[a-z-]+|victory-vendor|es-toolkit|immer|reselect|@reduxjs[\\/]toolkit|react-redux|redux|redux-thunk|decimal\.js-light|eventemitter3|tiny-invariant|use-sync-external-store|internmap)[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
});
