const coverage = ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'];

/** @type {import('jest').Config} */
module.exports = {
  randomize: true,
  // With an empty transform cache (every fresh CI runner), the first test in each React file
  // spends 5-9 s loading and compiling React Native; later tests take ~30 ms. Jest's default
  // 5 s timeout made whichever test ran first fail at random.
  testTimeout: 30000,
  restoreMocks: true,
  collectCoverageFrom: coverage,
  coverageReporters: ['text', 'lcov'],
  coverageThreshold: {
    global: { lines: 90, branches: 90, functions: 90, statements: 90 },
    './src/core/': { lines: 100, branches: 100, functions: 100, statements: 100 },
  },
  projects: [
    {
      displayName: 'core',
      testEnvironment: 'node',
      roots: ['<rootDir>/tests'],
      testMatch: ['<rootDir>/tests/core/**/*.test.ts'],
      transform: { '^.+\\.tsx?$': 'babel-jest' },
      restoreMocks: true,
      collectCoverageFrom: coverage,
    },
    {
      displayName: 'react',
      preset: '@react-native/jest-preset',
      roots: ['<rootDir>/tests'],
      testMatch: ['<rootDir>/tests/{react,widgets,examples}/**/*.test.{ts,tsx}'],
      // The example forms import the package by name; tests run them against the source,
      // with the library's single copy of React, React Native and React Hook Form.
      moduleNameMapper: {
        '^react-native-dynamic-json-form$': '<rootDir>/src/index.ts',
        '^(react|react-native|react-hook-form)$': '<rootDir>/node_modules/$1',
        '^react/(jsx-runtime|jsx-dev-runtime)$': '<rootDir>/node_modules/react/$1',
      },
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@testing-library)/)',
      ],
      restoreMocks: true,
      collectCoverageFrom: coverage,
    },
  ],
};
