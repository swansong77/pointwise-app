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
  collectCoverageFrom: ['src/safety/**/*.ts', 'src/vault/**/*.ts', 'src/events/signing.ts', 'src/events/contract.ts', 'src/connectors/**/*.ts', 'src/tenancy/keys.ts', '!src/connectors/agent/playwright-driver.ts', '!src/connectors/agent/browser.ts', '!src/vault/vault.provider.ts'],
  coverageDirectory: 'coverage/unit',
  coverageReporters: ['text-summary', 'json-summary'],
  coverageThreshold: { './src/safety/': { lines: 95, branches: 90, functions: 95, statements: 95 } },
};
