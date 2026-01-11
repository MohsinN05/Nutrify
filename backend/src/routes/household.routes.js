const express = require("express");
const db = require("../../config/db"); 

const router = express.Router();

function generateJoinCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/* 1. CREATE HOUSEHOLD (Transactional) */
router.post("/create", async (req, res) => {
  const { userId, houseName } = req.body;

  if (!userId || !houseName) return res.status(400).json({ error: "Missing details" });

  const connection = await db.getConnection(); 

  try {
    await connection.beginTransaction();

    // A. Check user status
    const [users] = await connection.query("SELECT household_id FROM users WHERE user_id = ?", [userId]);
    
    if (users.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "User not found" });
    }
    if (users[0].household_id) {
      await connection.rollback();
      return res.status(400).json({ error: "You are already in a household" });
    }

    // B. Create House
    // FIX: Changed 'house_name' to 'name' to match your SQL Schema
    const joinCode = generateJoinCode();
    const [houseResult] = await connection.query(
      "INSERT INTO households (name, join_code, created_by) VALUES (?, ?, ?)",
      [houseName, joinCode, userId]
    );
    const newHouseId = houseResult.insertId;

    // C. Update User
    await connection.query(
      "UPDATE users SET household_id = ?, role = 'admin' WHERE user_id = ?",
      [newHouseId, userId]
    );

    await connection.commit(); 

    res.json({
      message: "Household created",
      household: { houseId: newHouseId, houseName, joinCode, role: 'admin' }
    });

  } catch (err) {
    await connection.rollback(); 
    console.error("Create Error:", err);
    res.status(500).json({ error: "Failed to create household" });
  } finally {
    connection.release();
  }
});

/* 2. JOIN HOUSEHOLD */
router.post("/join", async (req, res) => {
  const { userId, joinCode } = req.body;

  if (!userId || !joinCode) return res.status(400).json({ error: "Missing details" });

  try {
    // A. Check User
    const [users] = await db.query("SELECT household_id FROM users WHERE user_id = ?", [userId]);
    if (users.length === 0) return res.status(404).json({ error: "User not found" });
    if (users[0].household_id) return res.status(400).json({ error: "You already belong to a household" });

    // B. Find Household
    // FIX: Changed 'house_name' to 'name'
    const [houses] = await db.query(
      "SELECT house_id, name, join_code FROM households WHERE join_code = ?", 
      [joinCode.toUpperCase()]
    );

    if (houses.length === 0) {
      return res.status(404).json({ error: "Invalid Join Code" });
    }

    const house = houses[0];

    // C. Update User
    await db.query(
      "UPDATE users SET household_id = ?, role = 'member' WHERE user_id = ?",
      [house.house_id, userId]
    );

    res.json({
      message: "Successfully joined household",
      household: {
        houseId: house.house_id,
        houseName: house.name, // Accessing the correct DB column 'name'
        joinCode: house.join_code,
        role: 'member'
      }
    });

  } catch (err) {
    console.error("Join House Error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/* 3. GET HOUSEHOLD INFO */
router.get("/:houseId", async (req, res) => {
  const { houseId } = req.params;

  try {
    // FIX: Changed 'h.house_name' to 'h.name'
    const sqlHouse = `
      SELECT h.house_id, h.name, h.join_code, h.created_at, h.created_by,
             creator.name as creator_name, creator.email as creator_email
      FROM households h
      LEFT JOIN users creator ON h.created_by = creator.user_id
      WHERE h.house_id = ?
    `;
    
    const [houseRows] = await db.query(sqlHouse, [houseId]);
    if (houseRows.length === 0) return res.status(404).json({ error: "Household not found" });

    // Get Members
    const sqlMembers = `
      SELECT user_id, name, email, role 
      FROM users 
      WHERE household_id = ? 
      ORDER BY role ASC 
    `;
    const [memberRows] = await db.query(sqlMembers, [houseId]);

    const houseData = houseRows[0];
    res.json({
      household: {
        houseId: houseData.house_id,
        houseName: houseData.name, // Accessing 'name' from query result
        joinCode: houseData.join_code,
        createdBy: {
          id: houseData.created_by,
          name: houseData.creator_name
        },
        members: memberRows
      }
    });

  } catch (err) {
    console.error("Get House Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

/* 4. LEAVE HOUSEHOLD */
router.post("/leave", async (req, res) => {
  const { userId } = req.body;

  if (!userId) return res.status(400).json({ error: "User ID is required" });

  try {
    const [userRows] = await db.query("SELECT household_id FROM users WHERE user_id = ?", [userId]);
    if (userRows.length === 0 || !userRows[0].household_id) {
        return res.status(400).json({ error: "User is not in a household" });
    }
    const houseId = userRows[0].household_id;

    // Reset User
    await db.query("UPDATE users SET household_id = NULL, role = 'member' WHERE user_id = ?", [userId]);
    
    // Check if empty
    const [remainingMembers] = await db.query("SELECT COUNT(*) as count FROM users WHERE household_id = ?", [houseId]);
    if (remainingMembers[0].count === 0) {
        await db.query("DELETE FROM households WHERE house_id = ?", [houseId]);
        return res.json({ message: "Left household. House deleted as it became empty." });
    }

    res.json({ message: "Successfully left household" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to leave household" });
  }
});

module.exports = router;