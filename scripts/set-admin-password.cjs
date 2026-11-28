'use strict';
// Changes the team overview password (admin.html). Only a salted SHA-256 hash is stored.
// Usage: node scripts/set-admin-password.cjs "new password"
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const password = process.argv[2] || '';
if (password.length < 12) {
  console.error('Use a password of at least 12 characters: node scripts/set-admin-password.cjs "new password"');
  process.exit(1);
}
const file = path.resolve(__dirname, '..', 'admin.html');
const source = fs.readFileSync(file, 'utf8');
const pattern = /var PASS_HASH = '[a-f0-9]{64}';/;
if (!pattern.test(source)) {
  console.error('Could not find PASS_HASH in admin.html');
  process.exit(1);
}
const hash = crypto.createHash('sha256').update('momentum-admin:' + password).digest('hex');
fs.writeFileSync(file, source.replace(pattern, `var PASS_HASH = '${hash}';`), 'utf8');
console.log('Password updated in admin.html. Run npm test, commit and deploy as usual.');
