// config/db.js
const mysql = require("mysql2");

// 1. Use createPool instead of createConnection (Better for servers)
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS, 
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// 2. Export 'pool.promise()' to allow using 'await' in your routes
module.exports = pool.promise();