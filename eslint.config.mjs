// Flat ESLint config for ESLint v9 + Next.js 16 (eslint-config-next v16+).
// eslint-config-next v16 exports a flat config array, so we can spread it directly.
import nextConfig from "eslint-config-next"

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "build/**",
      "dist/**",
      "public/sw*.js",
      "public/workbox-*.js",
    ],
  },
  ...nextConfig,
  {
    rules: {
      // Existing codebase uses <img> intentionally (base64/IndexedDB URLs).
      "@next/next/no-img-element": "off",
      "react/no-unescaped-entities": "off",
      // React 19 strict hooks rules — keep as warnings on legacy patterns to
      // avoid blocking lint runs while flagging issues for incremental cleanup.
      "react-hooks/exhaustive-deps": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
    },
  },
]

export default config
