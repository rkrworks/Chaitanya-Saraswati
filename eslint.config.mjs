import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/**",
      "build/**",
      "data/**",
      "assets/vendor/**",
      "apps/**",
      "packages/web-core/**",
      "packages/shared-data/**"
    ]
  },
  js.configs.recommended,
  {
    files: ["js/**/*.js", "packages/platform-bridge/**/*.js", "sw.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.browser,
        module: "readonly"
      }
    }
  },
  {
    files: ["sw.js"],
    languageOptions: {
      sourceType: "script",
      globals: {
        ...globals.serviceworker
      }
    }
  },
  {
    files: ["commitlint.config.cjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "commonjs",
      globals: {
        ...globals.node
      }
    }
  },
  {
    files: ["api/**/*.js", "scripts/**/*.mjs", "tests/**/*.mjs", "vitest.config.mjs", "eslint.config.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.node,
        ...globals.browser
      }
    }
  },
  {
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "smart"]
    }
  }
];
