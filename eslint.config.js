import js from '@eslint/js';
import {defineConfig, globalIgnores} from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// 따옴표, 줄바꿈 같은 모양은 Prettier가 맡는다. 여기에는 버그를 잡는 규칙만 둔다.
export default defineConfig([
  globalIgnores(['dist', 'src/apis/generated']),
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: {globals: globals.node},
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {globals: globals.browser},
    rules: {
      // {password, ...user}처럼 필드를 빼려고 적은 이름은 쓰지 않아도 된다.
      '@typescript-eslint/no-unused-vars': ['error', {ignoreRestSiblings: true}],
    },
  },
]);
