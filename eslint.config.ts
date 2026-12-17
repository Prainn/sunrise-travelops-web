import eslint from "@eslint/js";
import globals from "globals";
import * as typescriptEslint from "typescript-eslint";
import pluginVue from "eslint-plugin-vue";
import vueParser from "vue-eslint-parser";
import stylistic from "@stylistic/eslint-plugin";
import fs from "node:fs";

const asyncLoaderName = "[name=/^(fetch|load)[A-Z].*Async$/]";
const functionValue = ":matches(ArrowFunctionExpression, FunctionExpression)";

const templateRules = [
  {
    selector: "VElement[rawName=/^(button|el-button|ElButton|IconButton|icon-button)$/] "
      + ":matches(VText[value=/^\\s*[xX×✕✖]\\s*$/], VExpressionContainer > Literal[value=/^\\s*[xX×✕✖]\\s*$/])",
    message: "Use the Close icon for close buttons.",
  },
  {
    selector: "VElement[rawName=/^(el-select|ElSelect)$/] > VStartTag"
      + ":not(:has(VAttribute[directive=false][key.name=autocomplete][value.value=new-password]))"
      + ":not(:has(VAttribute[key.name.name=bind][key.argument.name=autocomplete][value.expression.value=new-password]))",
    message: "Set autocomplete to new-password on el-select.",
  },
  {
    selector: "VElement[name=label] VElement[rawName=/^el-?(input(-?number|-?tag)?|select(-?v2)?|cascader|date-?picker|time-?(picker|select)|checkbox(-?group|-?button)?|radio(-?group|-?button)?|switch|slider|rate|tree-?select|autocomplete|color-?picker|upload|transfer|mention)$/i]",
    message: "Use el-form-item to label Element Plus form controls.",
  },
  {
    selector: "VText[value=/·/], VLiteral[value=/·/], VExpressionContainer Literal[value=/·/], VExpressionContainer TemplateElement[value.cooked=/·/]",
    message: "Use spacing or punctuation for UI separators.",
  },
];

let autoImportGlobals: Record<string, "readonly"> = {};
try {
  autoImportGlobals =
    JSON.parse(fs.readFileSync("./.eslintrc-auto-import.json", "utf-8")).globals || {};
} catch (error) {
  console.warn("Could not load auto-import globals", error);
}

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/*.min.*",
      "**/auto-imports.d.ts",
      "**/components.d.ts",
      "types/**/*.d.ts",
    ],
  },

  eslint.configs.recommended,
  ...pluginVue.configs["flat/recommended"],
  ...typescriptEslint.configs.recommended,

  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,vue}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es2022,
        ...autoImportGlobals,
        __APP_INFO__: "readonly",
      },
    },
    plugins: {
      vue: pluginVue,
      "@typescript-eslint": typescriptEslint.plugin,
      "@stylistic": stylistic,
    },
    rules: {
      // 基础规则
      "no-console": ["error", { allow: ["warn", "error", "debug"] }],
      "no-debugger": "error",

      // ES6+ 规则
      "prefer-const": "error",
      "no-var": "error",
      "object-shorthand": "error",

      // 最佳实践
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-multi-spaces": "error",
      "no-multiple-empty-lines": ["error", { max: 1, maxBOF: 0, maxEOF: 0 }],
      "@stylistic/indent": ["error", 2, { SwitchCase: 1 }],
      "@stylistic/quotes": ["error", "double", { avoidEscape: true, allowTemplateLiterals: "always" }],
      "@stylistic/semi": ["error", "always"],

      // 禁用与 TypeScript 冲突的规则
      "no-unused-vars": "off",
      "no-undef": "off",
      "no-redeclare": "off",
      "@typescript-eslint/ban-ts-comment": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: [
            `FunctionDeclaration > Identifier.id${asyncLoaderName}`,
            `VariableDeclarator[id.name=/^(fetch|load)[A-Z].*Async$/] > ${functionValue}.init`,
            `Property[key.name=/^(fetch|load)[A-Z].*Async$/] > ${functionValue}.value`,
            `MethodDefinition > Identifier.key${asyncLoaderName}`,
          ].join(", "),
          message: "Drop the redundant Async suffix from fetch/load function names.",
        },
        {
          selector: "TSInterfaceDeclaration[id.name=/(VO|DTO)$/]",
          message: "Use domain names (Item/Form/Detail/QueryParams) instead of VO/DTO suffixes in frontend types.",
        },
        {
          selector: "TSTypeAliasDeclaration[id.name=/(VO|DTO)$/]",
          message: "Use domain names (Item/Form/Detail/QueryParams) instead of VO/DTO suffixes in frontend types.",
        },
      ],
    },
  },

  {
    files: ["**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        parser: typescriptEslint.parser,
        extraFileExtensions: [".vue"],
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      "vue/multi-word-component-names": "off",
      "vue/no-v-html": "error",
      "vue/no-restricted-syntax": ["error", ...templateRules],
      "vue/require-default-prop": "off",
      "vue/require-explicit-emits": "error",
      "vue/no-unused-vars": "error",
      "vue/no-mutating-props": "error",
      "vue/valid-v-for": "warn",
      "vue/no-template-shadow": "warn",
      "vue/return-in-computed-property": "warn",
      "vue/component-api-style": ["error", ["script-setup"]],
      "vue/define-props-declaration": ["error", "type-based"],
      "vue/define-emits-declaration": ["error", "type-based"],
      "vue/block-order": [
        "error",
        {
          order: ["template", "script", "style"],
        },
      ],
      "vue/html-self-closing": "off",
      "vue/html-indent": ["error", 2],
      "vue/first-attribute-linebreak": [
        "error",
        { singleline: "ignore", multiline: "below" },
      ],
      "vue/max-attributes-per-line": ["error", { singleline: 3, multiline: 1 }],
      "vue/html-closing-bracket-newline": [
        "error",
        { singleline: "never", multiline: "always" },
      ],
      "vue/html-closing-bracket-spacing": "error",
      "vue/multiline-html-element-content-newline": "error",
      "vue/singleline-html-element-content-newline": "error",
      "vue/component-name-in-template-casing": ["error", "PascalCase"],
      "@typescript-eslint/no-explicit-any": "error",
    },
  },

  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: {
      parser: typescriptEslint.parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        project: "./tsconfig.eslint.json",
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-empty-function": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-unused-expressions": "warn",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          fixStyle: "separate-type-imports",
          prefer: "type-imports",
        },
      ],
      "@typescript-eslint/no-import-type-side-effects": "error",
    },
  },

  {
    files: ["src/**/*.vue"],
    ignores: ["src/components/**"],
    rules: {
      "vue/no-restricted-syntax": [
        "error",
        ...templateRules,
        { selector: "VElement[rawName=/^(el-card|ElCard)$/]", message: "Use SectionCard in views." },
      ],
    },
  },

  {
    files: [
      "src/components/DictSelect/index.vue",
      "src/components/Hamburger/index.vue",
      "src/components/LangSelect/index.vue",
      "src/layouts/components/LayoutSidebar.vue",
      "src/layouts/components/LayoutSidebarItem.vue",
    ],
    rules: {
      "vue/define-props-declaration": "off",
      "vue/define-emits-declaration": "off",
    },
  },

  {
    files: ["**/*.d.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },

];
