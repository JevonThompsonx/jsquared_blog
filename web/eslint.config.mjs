import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextVitals,
  {
    ignores: [
      ".next/**",
      "coverage/**",
      "public/maplibre-worker.js",
      ".cloudflare/**",
      "dist/**",
      ".vinext/**",
    ],
  },
];

export default config;
