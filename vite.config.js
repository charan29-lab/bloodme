import { install } from "./server/vite-api.js";
import tailwind from "@tailwindcss/vite";
export default {
  plugins: [
    tailwind(),
    {
      name: "blood-inventory",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
  esbuild: { jsx: "automatic" },
};
