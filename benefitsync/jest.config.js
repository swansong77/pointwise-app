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
  collectCoverageFrom: ['src/engine/**/*.ts', 'src/connectors/**/*.ts', 'src/core/**/*.ts', '!src/connectors/connectors.provider.ts'],
  coverageDirectory: 'coverage/unit',
  coverageReporters: ['text-summary', 'json-summary'],
  coverageThreshold: { './src/engine/': { lines: 95, branches: 85, functions: 95, statements: 95 } },
};
