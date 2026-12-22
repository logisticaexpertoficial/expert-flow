import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  { ignores: [".next*/**", "out/**", "next-env.d.ts", "node_modules/**", ".smoke/**", "test-results/**", ".scratch/**", "seeds/**", "docs/import/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  { rules: { "react-hooks/rules-of-hooks": "error" } },
];

export default config;
