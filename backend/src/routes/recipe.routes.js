const express = require("express");
const router = express.Router();

// Get API key from environment variables
const SPOONACULAR_API_KEY = process.env.SPOONACULAR_API_KEY;

/* 1. AUTOCOMPLETE INGREDIENTS */
router.get("/autocomplete", async (req, res) => {
  try {
    const { query, number = 5 } = req.query;

    if (!query || query.length < 2) {
      return res.status(400).json({ error: "Query must be at least 2 characters" });
    }

    const url = `https://api.spoonacular.com/food/ingredients/autocomplete?query=${encodeURIComponent(query)}&number=${number}&metaInformation=true&apiKey=${SPOONACULAR_API_KEY}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }

    const data = await response.json();

    // Map to frontend-friendly format
    const formatted = data.map(item => ({
      id: item.id,
      name: item.name,
      image: item.image ? `https://spoonacular.com/cdn/ingredients_100x100/${item.image}` : null,
      possibleUnits: item.possibleUnits || ["g","kg","ml","ltr","pcs"]
    }));

    res.json(formatted);

  } catch (error) {
    console.error("Autocomplete Error:", error);
    res.status(500).json({ error: "Failed to fetch ingredient suggestions" });
  }
});


/* 2. GET INGREDIENT NUTRITION INFO */
router.get("/nutrition/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { amount = 100, unit = "g" } = req.query;

    const url = `https://api.spoonacular.com/food/ingredients/${id}/information?amount=${amount}&unit=${unit}&apiKey=${SPOONACULAR_API_KEY}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);

  } catch (error) {
    console.error("Nutrition Error:", error);
    res.status(500).json({ error: "Failed to fetch nutrition information" });
  }
});

/* 3. FIND RECIPES BY INGREDIENTS */
router.post("/find-by-ingredients", async (req, res) => {
  try {
    const { ingredients, number = 9, ranking = 1 } = req.body;

    if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
      return res.status(400).json({ error: "Ingredients array is required" });
    }

    // Join ingredient names with commas
    const ingredientsStr = ingredients.map(item => 
      typeof item === 'string' ? item : item.name
    ).join(',');

    const url = `https://api.spoonacular.com/recipes/findByIngredients?ingredients=${encodeURIComponent(ingredientsStr)}&number=${number}&ranking=${ranking}&ignorePantry=true&apiKey=${SPOONACULAR_API_KEY}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);

  } catch (error) {
    console.error("Find Recipes Error:", error);
    res.status(500).json({ error: "Failed to find recipes" });
  }
});

/* 4. SEARCH RECIPES BY QUERY */
router.get("/search", async (req, res) => {
  try {
    const { query, number = 10 } = req.query;

    if (!query) {
      return res.status(400).json({ error: "Search query is required" });
    }

    const url = `https://api.spoonacular.com/recipes/complexSearch?query=${encodeURIComponent(query)}&number=${number}&apiKey=${SPOONACULAR_API_KEY}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);

  } catch (error) {
    console.error("Recipe Search Error:", error);
    res.status(500).json({ error: "Failed to search recipes" });
  }
});

/* 5. GET RECIPE DETAILS */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const url = `https://api.spoonacular.com/recipes/${id}/information?apiKey=${SPOONACULAR_API_KEY}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Spoonacular API error: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);

  } catch (error) {
    console.error("Get Recipe Error:", error);
    res.status(500).json({ error: "Failed to get recipe details" });
  }
});

module.exports = router;