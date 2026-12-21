import antfu from '@antfu/eslint-config'

export default antfu(
  {
    ignores: [
      'dist/**',
      '.quasar/**',
      'src/vendor/leaflet_markercluster/**',
      '**/*.md',
    ],
  },
  {
    languageOptions: {
      globals: {
        L: 'readonly',
        ga: 'readonly',
        cordova: 'readonly',
        __statics: 'readonly',
        __QUASAR_SSR__: 'readonly',
        __QUASAR_SSR_SERVER__: 'readonly',
        __QUASAR_SSR_CLIENT__: 'readonly',
        __QUASAR_SSR_PWA__: 'readonly',
        Capacitor: 'readonly',
        chrome: 'readonly',
      },
    },
  },
  {
    // Rules that require business-logic changes are deferred to later stages.
    // This stage only switches the toolchain, so code semantics stay untouched.
    rules: {
      'eqeqeq': 'off',
      'vue/eqeqeq': 'off',
      'no-alert': 'off',
      'node/prefer-global/process': 'off',
      'no-console': 'off',
      'no-cond-assign': 'off',
      'new-cap': 'off',
      'no-empty': 'off',
      'no-use-before-define': 'off',
      'ts/no-use-before-define': 'off',
      'unused-imports/no-unused-vars': 'off',
      'no-unused-vars': 'off',
      'regexp/no-useless-escape': 'off',
      'regexp/no-useless-flag': 'off',
      'eslint-comments/no-unlimited-disable': 'off',
      'vue/order-in-components': 'off',
      'vue/require-explicit-emits': 'off',
      'vue/no-template-shadow': 'off',
      'jsdoc/check-param-names': 'off',
      'jsdoc/require-returns-description': 'off',
    },
  },
  {
    // Project-wide naming gate: variables, functions and parameters use camelCase
    // (PascalCase allowed for component vars). Third-party fields and storage keys
    // are data values, not identifiers, and stay out of scope.
    files: ['src/**/*.ts', 'src/**/*.vue'],
    rules: {
      'ts/naming-convention': [
        'error',
        {
          selector: 'variable',
          format: ['camelCase', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: ['function', 'parameter'],
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
      ],
    },
  },
  {
    // Blue between declaration blocks and trailing exports for readability.
    files: ['src/**/*.ts'],
    rules: {
      'padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'export' },
        { blankLine: 'any', prev: 'export', next: 'export' },
      ],
    },
  },
  {
    // Vue single-file components use PascalCase filenames to match component names.
    files: ['src/**/*.vue'],
    rules: {
      'unicorn/filename-case': [
        'error',
        { case: 'pascalCase', checkDirectories: false },
      ],
    },
  },
)
