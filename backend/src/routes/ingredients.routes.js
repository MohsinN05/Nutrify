const express = require("express");
const db = require("../../config/db"); 

const router = express.Router();

/* 1. GET ALL INVENTORY ITEMS (For a Household) */
router.get("/:houseId", async (req, res) => {
  const { houseId } = req.params;

  try {
    // JOIN inventory with ingredients to get the name/image/category
    const sql = `
      SELECT 
        inv.inventory_id,
        inv.quantity_amount,
        inv.quantity_unit,
        inv.expiry_date,
        ing.name,
        ing.image,
        ing.category,
        ing.ingredient_id,
        u.name as added_by_name
      FROM inventory inv
      JOIN ingredients ing ON inv.ingredient_id = ing.ingredient_id
      LEFT JOIN users u ON inv.added_by = u.user_id
      WHERE inv.household_id = ?
      ORDER BY inv.expiry_date ASC
    `;

    const [ingredients] = await db.query(sql, [houseId]);
    res.json({ ingredients });

  } catch (err) {
    console.error("Get Inventory Error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

/* 2. ADD ITEM TO INVENTORY (Smart Logic) */
router.post("/add", async (req, res) => {
  console.log("📥 Adding Item:", req.body); 

  const { 
    householdId, userId, name, quantityAmount, quantityUnit, expiryDate, category, image,
    nutrition // The full nutrition object from frontend
  } = req.body;

  if (!householdId || !userId || !name) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const connection = await db.getConnection(); // Get a dedicated connection for transaction

  try {
    await connection.beginTransaction();

    // STEP 1: Check if this ingredient already exists in the Master 'ingredients' table
    // We check by name to avoid duplicates
    let [rows] = await connection.query("SELECT ingredient_id FROM ingredients WHERE name = ?", [name]);
    let ingredientId;

    if (rows.length > 0) {
      // Exists: Use its ID
      ingredientId = rows[0].ingredient_id;
    } else {
      // Does Not Exist: Create it in Master Library
      const imageToSave = image ? image : 'default.png';
      const nut = nutrition || {}; // Safe fallback

      const insertIngSql = `
        INSERT INTO ingredients 
        (name, image, category, calories, protein, carbs, fat, fiber, sugar, sodium, cholesterol, 
         vitamin_a, vitamin_c, vitamin_d, vitamin_b12, calcium, iron, magnesium, potassium, zinc) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const [result] = await connection.query(insertIngSql, [
        name, imageToSave, category || 'Pantry',
        nut.calories || 0, nut.protein || 0, nut.carbs || 0, nut.fat || 0,
        nut.fiber || 0, nut.sugar || 0, nut.sodium || 0, nut.cholesterol || 0,
        nut.vitamin_a || 0, nut.vitamin_c || 0, nut.vitamin_d || 0, nut.vitamin_b12 || 0,
        nut.calcium || 0, nut.iron || 0, nut.magnesium || 0, nut.potassium || 0, nut.zinc || 0
      ]);
      
      ingredientId = result.insertId;
    }

    // STEP 2: Add to 'inventory' table
    const insertInvSql = `
      INSERT INTO inventory 
      (household_id, ingredient_id, added_by, quantity_amount, quantity_unit, expiry_date) 
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    await connection.query(insertInvSql, [
      householdId, 
      ingredientId, 
      userId, 
      quantityAmount || 1, 
      quantityUnit || 'pcs', 
      expiryDate || null
    ]);

    await connection.commit(); // Save everything
    res.status(201).json({ message: "Item added to inventory" });

  } catch (err) {
    await connection.rollback(); // Undo changes if something failed
    console.error("Add Logic Error:", err);
    res.status(500).json({ error: "Failed to add item" });
  } finally {
    connection.release(); // Close connection
  }
});

/* 3. UPDATE INVENTORY ITEM */
router.put("/:inventoryId", async (req, res) => {
  const { inventoryId } = req.params;
  const { quantityAmount, quantityUnit, expiryDate } = req.body;

  try {
    const sql = `
      UPDATE inventory 
      SET quantity_amount = ?, quantity_unit = ?, expiry_date = ?
      WHERE inventory_id = ?
    `;

    await db.query(sql, [quantityAmount, quantityUnit, expiryDate, inventoryId]);
    res.json({ message: "Stock updated successfully" });

  } catch (err) {
    console.error("Update Error:", err);
    res.status(500).json({ error: "Failed to update item" });
  }
});

/* 4. DELETE FROM INVENTORY */
router.delete("/:inventoryId", async (req, res) => {
  const { inventoryId } = req.params;

  try {
    // We only delete from inventory, the master ingredient definition stays forever
    await db.query("DELETE FROM inventory WHERE inventory_id = ?", [inventoryId]);
    res.json({ message: "Item removed from pantry" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete item" });
  }
});

module.exports = router;