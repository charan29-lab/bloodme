import react from "eslint-plugin-react";
export default [
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: Object.fromEntries(
        "window document navigator crypto localStorage sessionStorage fetch AbortSignal URLSearchParams location setTimeout clearTimeout setInterval clearInterval confirm alert FormData"
          .split(" ")
          .map((k) => [k, "readonly"]),
      ),
    },
    plugins: { react },
    rules: {
      "react/jsx-uses-vars": "error",
      "no-undef": "error",
      "no-unused-vars": ["error", { varsIgnorePattern: "React" }],
      "no-unreachable": "error",
    },
  },
];
