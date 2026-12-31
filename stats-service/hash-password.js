"use strict";
// Prints a value for ADMIN_PASSWORD_HASH. The password itself is never stored.
// Usage: node stats-service/hash-password.js "a long password"
const { hashPassword } = require("./server.js");
const password = process.argv[2] || "";
if (password.length < 12) {
  console.error('Use at least 12 characters: node stats-service/hash-password.js "a long password"');
  process.exit(1);
}
console.log(hashPassword(password));
