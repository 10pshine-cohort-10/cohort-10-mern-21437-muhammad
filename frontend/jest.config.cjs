// @ts-check

/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'jsdom',
  passWithNoTests: true,
  // call counts must not leak from one test into the next
  clearMocks: true,
  setupFilesAfterEnv: ['<rootDir>/src/test/setupTests.ts'],
  moduleNameMapper: {
    '\\.(css)$': '<rootDir>/src/test/styleMock.ts',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/test/**', '!src/**/*.d.ts'],
  coverageReporters: ['text', 'lcov'],
};

module.exports = config;
