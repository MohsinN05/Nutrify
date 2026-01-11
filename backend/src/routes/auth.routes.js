const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken"); // Make sure to: npm install jsonwebtoken
const db = require("../../config/db"); // Assuming this exports pool.promise()

const router = express.Router();

/* REGISTER */
router.post("/register", async (req, res) => {
  const { name, email, password, age, gender } = req.body;

  try {
    // 1. Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 2. Insert User
    // Note: We use await here. db.query returns [rows, fields]
    const [result] = await db.query(
      `INSERT INTO users (name, email, password, age, gender) VALUES (?, ?, ?, ?, ?)`,
      [name, email, hashedPassword, age, gender]
    );

    res.status(201).json({ 
      message: "User registered successfully", 
      userId: result.insertId 
    });

  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: "Email already exists" });
    }
    res.status(500).json({ error: "Server error" });
  }
});

/* LOGIN */


/* LOGIN */
router.post("/login", async (req, res) => {
  console.log("LOGIN BODY:", req.body);
  const { email, password } = req.body;

  try {
    // FIX: Changed 'h.house_name' to 'h.name AS house_name' to match your DB schema
    const sql = `
      SELECT u.user_id, u.name, u.email, u.password, u.age, u.gender, u.household_id, u.role,
             h.name AS house_name, h.join_code
      FROM users u
      LEFT JOIN households h ON u.household_id = h.house_id
      WHERE u.email = ?
    `;

    const [users] = await db.query(sql, [email]);

    if (users.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = users[0];

    // 2. Compare Password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // 3. Generate JWT Token
    const token = jwt.sign(
      { id: user.user_id, email: user.email }, 
      process.env.JWT_SECRET || "super_secret_key", 
      { expiresIn: "1h" } 
    );

    // 4. Remove password from the response object
    delete user.password;

    res.json({
      message: "Login successful",
      token: token,
      user: {
        userId: user.user_id,
        name: user.name,
        email: user.email,
        age: user.age,
        gender: user.gender,
        houseId: user.household_id,
        houseName: user.house_name, // This now works because of the Alias above
        joinCode: user.join_code,
        role: user.role
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;