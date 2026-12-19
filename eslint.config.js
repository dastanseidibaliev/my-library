export default [
  { ignores: ['dist/**', 'dist-local/**', 'node_modules/**', 'public/**', 'data/**', 'src/vendor/**'] },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    rules: {
      'no-debugger': 'error',
      'no-unreachable': 'error',
      'no-duplicate-case': 'error',
      'no-dupe-keys': 'error',
      'no-constant-binary-expression': 'error',
      'no-redeclare': 'error',
      'no-fallthrough': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
];
