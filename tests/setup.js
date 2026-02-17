const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.PORT = 3001;

const testDataDir = path.join(__dirname, '../server/data');
const testUsersFile = path.join(testDataDir, 'users.json');

beforeEach(() => {
  try {
    if (fs.existsSync(testUsersFile)) {
      fs.copyFileSync(testUsersFile, testUsersFile + '.backup');
    }
    fs.writeFileSync(testUsersFile, JSON.stringify([]));
  } catch (err) {
    console.error('Setup failed:', err);
  }
});

afterEach(() => {
  try {
    const backupFile = testUsersFile + '.backup';
    if (fs.existsSync(backupFile)) {
      fs.copyFileSync(backupFile, testUsersFile);
      fs.unlinkSync(backupFile);
    }
  } catch (err) {
    console.error('Teardown failed:', err);
  }
});
