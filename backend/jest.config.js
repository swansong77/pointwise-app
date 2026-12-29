/** Unit tests: pure domain + services with mocked Prisma. */
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  // the default (one worker per core, minus one) can exhaust 16 GB of memory
  // not in CI: its runner has the memory to itself, and the limit restarts workers so often that the job takes three times as long
  ...(process.env.CI ? {} : { maxWorkers: 3, workerIdleMemoryLimit: '1GB' }),
  moduleFileExtensions: ['ts', 'js', 'json'],
  testMatch: ['<rootDir>/test/unit/**/*.spec.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
  // the browser extensions import their own modules as './x.js' (ES modules); map those to the .ts sources
  // (src/common is a link to the shared extension-common/src)
  moduleNameMapper: { '^(\\.{1,2}/[A-Za-z0-9./-]+)\\.js$': '$1' },
  collectCoverageFrom: ['src/domain/**/*.ts', 'src/ai/**/*.ts', 'src/**/*.service.ts', '!src/**/prisma.service.ts', '!src/jobs/mail.service.ts'],
  coverageDirectory: 'coverage/unit',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold: {
    './src/domain/': { lines: 95, branches: 90, functions: 95, statements: 95 },
  },
};
