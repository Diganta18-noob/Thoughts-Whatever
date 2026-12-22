import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

// React Compiler rules introduced with eslint-config-next 16. The code predates
// them, so existing hits are reported as warnings rather than failing CI.
const compilerRules = {
  "react-hooks/set-state-in-effect": "warn",
  "react-hooks/error-boundaries": "warn",
  "react-hooks/immutability": "warn",
  "react-hooks/refs": "warn",
};

const config = [
  { ignores: [".next/**", "node_modules/**", "tmp/**", "scratch/**", "next-env.d.ts"] },
  ...nextCoreWebVitals.map((entry) =>
    entry.plugins?.["react-hooks"]
      ? { ...entry, rules: { ...entry.rules, ...compilerRules } }
      : entry,
  ),
];

export default config;
