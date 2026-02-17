module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'server/**/*.js',
    '!server/data/**'
  ],
  testMatch: ['**/tests/**/*.test.js'],
  testTimeout: 10000
};
