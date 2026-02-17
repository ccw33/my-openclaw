const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.PORT = 3001;

const testDataDir = path.join(__dirname, '../server/data');
const testUsersFile = path.join(testDataDir, 'users.json');

beforeEach(() => {
  if (fs.existsSync(testUsersFile)) {
    fs.copyFileSync(testUsersFile, testUsersFile + '.backup');
  }
  fs.writeFileSync(testUsersFile, JSON.stringify([]));
});

afterEach(() => {
  if (fs.existsSync(testUsersFile + '.backup')) {
    fs.copyFileSync(testUsersFile + '.backup', testUsersFile);
    fs.unlinkSync(testUsersFile + '.backup');
  }
});
