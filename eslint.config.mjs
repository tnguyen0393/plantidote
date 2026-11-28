import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", "out/**", "reference/**", "next-env.d.ts"],
  },
  {
    rules: {
      // Static export has no image optimizer. Photos use <img width height loading="lazy">.
      "@next/next/no-img-element": "off",
    },
  },
];

export default eslintConfig;
