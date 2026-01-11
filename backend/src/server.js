require("dotenv").config(); // Load environment variables
const express = require("express");
const cors = require("cors");

// Import Routes
const authRoutes = require("./routes/auth.routes");
const householdRoutes = require("./routes/household.routes");
const ingredientRoutes = require("./routes/ingredients.routes");
const recipeRoutes = require("./routes/recipe.routes"); // ✅ NEW

const app = express();

// Middleware
app.use(cors()); // Allow frontend to communicate with backend
app.use(express.json()); // Parse JSON bodies

// Route Handling
app.use("/api/auth", authRoutes);            // Login & Register
app.use("/api/households", householdRoutes); // Create, Join, Leave House
app.use("/api/ingredients", ingredientRoutes); // Add, Edit, Delete Food
app.use("/api/recipes", recipeRoutes);       // ✅ NEW - Recipe proxy routes

// Simple Root Route (Sanity Check)
app.get("/", (req, res) => {
  res.send("✅ Nutrify API is running!");
});

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    message: "Nutrify API is running",
    spoonacularConfigured: !!process.env.SPOONACULAR_API_KEY
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send({ error: 'Something went wrong!' });
});

// Start Server
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔑 Spoonacular API: ${process.env.SPOONACULAR_API_KEY ? 'Configured ✅' : 'Missing ⚠️'}`);
});