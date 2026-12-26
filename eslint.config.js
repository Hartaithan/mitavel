const expo = require("eslint-config-expo/flat");
const prettier = require("eslint-config-prettier");
const { defineConfig, globalIgnores } = require("eslint/config");

module.exports = defineConfig([
  expo,
  prettier,
  globalIgnores([
    // build & runtime outputs
    ".expo/**",
    "dist/**",
    "web-build/**",
    "coverage/**",
    // native build artifacts
    "android/**",
    "ios/**",
    ".kotlin/**",
    // local & tooling directories
    ".local/**",
    ".codegraph/**",
    ".impeccable/**",
    ".vscode/**",
    // static assets, mockups & docs
    "assets/**",
    "design/**",
    "docs/**",
    "openspec/**",
    // generated files
    "expo-env.d.ts",
    "src/uniwind-types.d.ts",
    "src/database/schema/generated-ddl.ts",
  ]),
  {
    rules: {
      eqeqeq: "error",
      "no-console": ["error", { allow: ["info", "error", "warn"] }],
      "no-unused-vars": "off",
      "func-style": ["error", "expression"],
      "no-restricted-syntax": [
        "error",
        {
          selector: "FunctionDeclaration",
          message:
            "Function declarations are not allowed. Use arrow functions instead.",
        },
        {
          selector:
            "FunctionExpression:not(MethodDefinition > FunctionExpression)",
          message:
            "Function expressions are not allowed. Use arrow functions instead.",
        },
      ],
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    files: ["src/ui/**/*.{ts,tsx}"],
    rules: {
      "func-style": "off",
      "no-restricted-syntax": "off",
    },
  },
]);
