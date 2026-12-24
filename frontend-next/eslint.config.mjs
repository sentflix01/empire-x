import js from "@eslint/js";
import tseslint from "typescript-eslint";
import pluginReact from "eslint-plugin-react";
import pluginReactHooks from "eslint-plugin-react-hooks";
import pluginNext from "@next/eslint-plugin-next";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default [
  // Global ignores — must be first
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "coverage/**",
      "test-results/**",
      ".playwright-tmp/**",
      "next-env.d.ts",
      "**/__mocks__/**",
    ],
  },
  // Base JS rules
  js.configs.recommended,
  // TypeScript rules
  ...tseslint.configs.recommended,
  // React plugin
  {
    plugins: {
      react: pluginReact,
      "react-hooks": pluginReactHooks,
      "@next/next": pluginNext,
    },
    settings: {
      react: { version: "detect" },
    },
    rules: {
      // Next.js recommended rules
      ...pluginNext.configs.recommended.rules,
      ...pluginNext.configs["core-web-vitals"].rules,
      // React
      "react/react-in-jsx-scope": "off",
      "react/no-unescaped-entities": "off",
      // React Hooks
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      // TypeScript relaxations
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_" }],
      // Empty catch blocks are intentional in many places (swallowed errors)
      "no-empty": "off",
      // One confirmation pattern (audit NB-331): lib/confirmAction.ts, not the
      // browser's unstyled, untranslatable, suppressible alert/confirm/prompt.
      "no-alert": "error",
    },
  },
  // Accessibility (audit NB-070; WCAG 2.2 SC 1.3.1, 2.1.1, 4.1.2): the
  // jsx-a11y recommended rules, as errors. A modal backdrop that closes on a
  // click outside the panel is role="presentation" (Escape is the keyboard
  // way); the panel inside carries role="dialog".
  {
    files: ["**/*.{jsx,tsx}"],
    ...jsxA11y.flatConfigs.recommended,
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Our label text sits a few elements deep (icon + text + hint), and the
      // design-system fields (Input, Textarea, Checkbox, Select) are controls.
      "jsx-a11y/label-has-associated-control": ["error", {
        assert: "either",
        depth: 4,
        controlComponents: ["Input", "Textarea", "Checkbox", "Select", "Switch"],
        // The design-system Label is a <label> too (audit NB-326).
        labelComponents: ["Label"],
      }],
    },
  },
  // Browser service workers and the legacy Tailwind config have their own
  // runtime globals and should not inherit the Node/React source assumptions.
  {
    files: ["public/sw.js"],
    languageOptions: {
      globals: {
        self: "readonly",
        caches: "readonly",
        fetch: "readonly",
        clients: "readonly",
        Response: "readonly",
        URL: "readonly",
      },
    },
  },
];
