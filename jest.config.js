const coverage = ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'];

/** @type {import('jest').Config} */
module.exports = {
  randomize: true,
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
      testMatch: ['<rootDir>/tests/{react,widgets}/**/*.test.{ts,tsx}'],
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@testing-library)/)',
      ],
      restoreMocks: true,
      collectCoverageFrom: coverage,
    },
  ],
};
