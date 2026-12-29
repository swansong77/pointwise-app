/** Unit tests: pure logic (safety, vault, connectors, normalization, recommendations) with no database. */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  // the default (one worker per core, minus one) can exhaust 16 GB of memory
  // not in CI: its runner has the memory to itself, and the limit restarts workers so often that the job takes three times as long
  ...(process.env.CI ? {} : { maxWorkers: 3, workerIdleMemoryLimit: '1GB' }),
  moduleFileExtensions: ['ts', 'js', 'json'],
  testMatch: ['<rootDir>/test/unit/**/*.spec.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
  collectCoverageFrom: ['src/**/*.ts', '!src/platform/**', '!src/main.ts'],
  coverageDirectory: 'coverage/unit',
  coverageReporters: ['text-summary', 'json-summary'],
  coverageThreshold: {},
};
