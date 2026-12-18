import tailwindcss from "@tailwindcss/vite";
let endpoint, region;
export default {
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
  plugins: [
    tailwindcss(),
    {
      name: "restrict-production-connections",
      apply: "build",
      configResolved(config) {
        endpoint = config.env.VITE_API;
        region = config.env.VITE_POOL?.split("_")[0];
      },
      transformIndexHtml() {
        const api = endpoint || "";
        const targets =
          /^https:\/\/[a-zA-Z0-9.-]+$/.test(api) && /^[a-z0-9-]+$/.test(region)
            ? api + " https://cognito-idp." + region + ".amazonaws.com"
            : "";
        return [
          {
            tag: "meta",
            injectTo: "head-prepend",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content: "connect-src 'self' blob: " + targets,
            },
          },
        ];
      },
    },
  ],
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/*.sqlite*",
        "**/.venv/**",
      ],
    },
    proxy: {
      "/api": `http://127.0.0.1:${Number(process.env.SORTED_PORT || 8787)}`,
    },
  },
};
