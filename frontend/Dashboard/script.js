// Ensure this matches your backend structure (e.g. server.js must use /api)
    // Configuration
const API_URL = "http://localhost:8080/api";
// ❌ REMOVED: const SPOONACULAR_KEY = ... (now handled by backend)

const IMG_SIZE = "100x100"; 
const IMG_BASE = `https://img.spoonacular.com/ingredients_${IMG_SIZE}/`;

let currentUser = null;
let householdInventory = []; 

// --- AUTH CHECK ---
window.onload = () => {
    const userStr = localStorage.getItem("nutrify_user") || sessionStorage.getItem("nutrify_user");
    if (!userStr) { window.location.href = "../LoginPage/index.html"; return; }
    currentUser = JSON.parse(userStr);
    updateUI();
};

// --- VIEW CONTROLLER ---
function updateUI() {
    if (!currentUser) return;
    document.getElementById("navAvatar").innerText = currentUser.name[0].toUpperCase();
    
    const mainDashboard = document.getElementById("mainDashboard");
    const householdSetup = document.getElementById("householdSetup");

    if (currentUser.houseId) {
        mainDashboard.style.display = 'block';
        householdSetup.style.display = 'none';
        
        document.getElementById("displayHouseName").innerText = currentUser.houseName;
        document.getElementById("displayJoinCode").innerText = currentUser.joinCode || currentUser.houseCode;
        document.getElementById("welcomeHeader").innerText = `Hello, ${currentUser.name.split(" ")[0]}!`;
        fetchStats();
    } else {
        householdSetup.style.display = 'block';
        mainDashboard.style.display = 'none';
    }
}

// --- HOUSEHOLD ACTIONS ---
async function createHouse() {
    const houseName = prompt("Enter a name for your new household:");
    if(!houseName) return;

    try {
        const res = await fetch(`${API_URL}/households/create`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: currentUser.userId, houseName })
        });
        const data = await res.json();
        
        if(res.ok) {
            currentUser.houseId = data.household.houseId;
            currentUser.houseName = data.household.houseName;
            currentUser.joinCode = data.household.joinCode;
            currentUser.role = 'admin';
            
            localStorage.setItem("nutrify_user", JSON.stringify(currentUser));
            
            alert("Household created! Welcome.");
            updateUI();
        } else {
            alert(data.error || "Failed to create household");
        }
    } catch(e) { console.error(e); alert("Server error"); }
}

async function joinHouse() {
    const code = prompt("Enter the 6-character Join Code:");
    if(!code) return;

    try {
        const res = await fetch(`${API_URL}/households/join`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: currentUser.userId, joinCode: code })
        });
        const data = await res.json();
        
        if(res.ok) {
            currentUser.houseId = data.household.houseId;
            currentUser.houseName = data.household.houseName;
            currentUser.joinCode = data.household.joinCode;
            currentUser.role = 'member';
            
            localStorage.setItem("nutrify_user", JSON.stringify(currentUser));
            
            alert("Joined successfully!");
            updateUI();
        } else {
            alert(data.error || "Failed to join");
        }
    } catch(e) { console.error(e); alert("Server error"); }
}

// --- INVENTORY LOGIC ---
async function fetchStats() {
    try {
        const res = await fetch(`${API_URL}/ingredients/${currentUser.houseId}`);
        const data = await res.json();
        if(data.ingredients) {
            householdInventory = data.ingredients;
            
            const items = data.ingredients;
            document.getElementById("statTotal").innerText = items.length;
            
            const today = new Date();
            const threeDaysLater = new Date();
            threeDaysLater.setDate(today.getDate() + 3);

            const expiringCount = items.filter(item => {
                if(!item.expiry_date) return false;
                const expDate = new Date(item.expiry_date);
                return expDate >= today && expDate <= threeDaysLater;
            }).length;

            document.getElementById("statExpiring").innerText = expiringCount;
            document.getElementById("statFresh").innerText = items.length - expiringCount;

            renderInventory(items);
        }
    } catch(e) { console.error(e); }
}

function renderInventory(items) {
    const grid = document.getElementById("inventoryGrid");
    grid.innerHTML = ""; 

    if (items.length === 0) {
        grid.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color:#999; padding:2rem;">Your pantry is empty. Click "+ Add Item" to start!</div>';
        return;
    }

    items.forEach(item => {
        let fullImageUrl = item.image || "https://spoonacular.com/cdn/ingredients_100x100/default.png";

        let dateDisplay = "No Expiry";
        let warningClass = "";
        if (item.expiry_date) {
            const dateObj = new Date(item.expiry_date);
            dateDisplay = dateObj.toLocaleDateString();
            const diffDays = Math.ceil((dateObj - new Date()) / (1000 * 60 * 60 * 24)); 
            if (diffDays <= 3) warningClass = "warning";
            if (diffDays < 0) { dateDisplay = "Expired"; warningClass = "warning"; }
        }

        const displayCategory = item.category ? item.category : '';
        const deleteId = item.inventory_id || item.ingredient_id; 

        const card = `
    <div class="inv-card">
        <div class="delete-item" onclick="deleteItem(${deleteId})">&times;</div>
        <img src="${fullImageUrl}" class="inv-img" alt="${item.name}" onerror="this.src='https://spoonacular.com/cdn/ingredients_100x100/default.png'">
        <div class="inv-name">${item.name}</div>
        <div class="inv-qty">${item.quantity_amount} ${item.quantity_unit}</div>
        <div class="inv-tag">${displayCategory}</div>
        <div class="inv-expiry ${warningClass}">⏳ ${dateDisplay}</div>
    </div>
`;
        grid.innerHTML += card;
    });
}

async function deleteItem(id) {
    if(!confirm("Remove this item from pantry?")) return;
    try {
        const res = await fetch(`${API_URL}/ingredients/${id}`, { method: 'DELETE' });
        if(res.ok) fetchStats(); 
    } catch(e) { console.error(e); }
}

// --- MODAL & FORM HELPERS ---
function openModal() { document.getElementById("addItemModal").classList.remove("hidden"); }
function closeModal() { document.getElementById("addItemModal").classList.add("hidden"); resetSelection(); }

function resetSelection() {
    document.getElementById("addItemForm").reset();
    document.getElementById("selectionPreview").style.display = "none";
    document.getElementById("searchGroup").style.display = "block";
    document.getElementById("autocompleteList").innerHTML = "";
    document.getElementById("itemUnit").innerHTML = "";
    document.getElementById("existingAlert").style.display = "none";
    document.getElementById("itemUnit").disabled = false;
    document.getElementById("existingInventoryId").value = "";
    document.getElementById("currentStock").value = "";
    document.getElementById("amountLabel").innerText = "Amount";
    document.getElementById("submitBtn").innerText = "Add Item";
    document.getElementById("nutritionLoading").style.display = "none";
}

// --- AUTOCOMPLETE LOGIC (NOW SECURE) ---
const searchInput = document.getElementById("itemSearch");
const resultsDiv = document.getElementById("autocompleteList");
let timeoutId;

searchInput.addEventListener("input", () => {
    clearTimeout(timeoutId);
    const query = searchInput.value;
    if (query.length < 2) { resultsDiv.classList.add("hidden"); return; }
    timeoutId = setTimeout(() => fetchSuggestions(query), 400);
});

async function fetchSuggestions(query) {
    try {
        // ✅ NOW CALLS YOUR BACKEND (API key is hidden)
        const url = `${API_URL}/recipes/autocomplete?query=${encodeURIComponent(query)}&number=5`;
        const res = await fetch(url);
        
        if (!res.ok) {
            console.error('Autocomplete failed:', res.status);
            return;
        }
        
        const data = await res.json();
        showSuggestions(data);
    } catch (error) {
        console.error('Autocomplete error:', error);
    }
}

function showSuggestions(items) {
    resultsDiv.innerHTML = "";
    if (items.length === 0) { 
        resultsDiv.classList.add("hidden"); 
        return; 
    }
    resultsDiv.classList.remove("hidden");
    items.forEach(item => {
        const imgSrc = item.image || "https://spoonacular.com/cdn/ingredients_100x100/default.png";
        const div = document.createElement("div");
        div.className = "autocomplete-item";
        div.innerHTML = `<img src="${imgSrc}"><span>${item.name}</span>`;
        div.addEventListener("click", () => selectItem(item));
        resultsDiv.appendChild(div);
    });
}


async function selectItem(item) {
    document.getElementById("searchGroup").style.display = "none";
    document.getElementById("selectionPreview").style.display = "flex";
    document.getElementById("nutritionLoading").style.display = "block";
    
    document.getElementById("previewImage").src = item.image || "https://spoonacular.com/cdn/ingredients_100x100/default.png";
    document.getElementById("previewName").innerText = item.name;

    document.getElementById("finalName").value = item.name;
    document.getElementById("finalImage").value = item.image;

    try {
        // ✅ NOW CALLS YOUR BACKEND (API key is hidden)
        const nutRes = await fetch(`${API_URL}/recipes/nutrition/${item.id}?amount=100&unit=g`);
        
        if (!nutRes.ok) {
            throw new Error('Nutrition fetch failed');
        }
        
        const nutData = await nutRes.json();
        
        // Extract category (aisle) from nutrition API response
        const rawAisle = nutData.aisle || 'Pantry'; // Default to 'Pantry' if no aisle
        document.getElementById("finalCategory").value = rawAisle;
        
        const getNut = (name) => {
            const n = nutData.nutrition.nutrients.find(x => x.name === name);
            return n ? n.amount : 0;
        };

        document.getElementById("finalCal").value = getNut("Calories");
        document.getElementById("finalProtein").value = getNut("Protein");
        document.getElementById("finalCarbs").value = getNut("Carbohydrates");
        document.getElementById("finalFat").value = getNut("Fat");
        document.getElementById("finalFiber").value = getNut("Fiber");
        document.getElementById("finalSugar").value = getNut("Sugar");
        document.getElementById("finalSodium").value = getNut("Sodium");
        document.getElementById("finalCholesterol").value = getNut("Cholesterol");
        document.getElementById("finalVitA").value = getNut("Vitamin A");
        document.getElementById("finalVitC").value = getNut("Vitamin C");
        document.getElementById("finalVitD").value = getNut("Vitamin D");
        document.getElementById("finalVitB12").value = getNut("Vitamin B12");
        document.getElementById("finalCalcium").value = getNut("Calcium");
        document.getElementById("finalIron").value = getNut("Iron");
        document.getElementById("finalMagnesium").value = getNut("Magnesium");
        document.getElementById("finalPotassium").value = getNut("Potassium");
        document.getElementById("finalZinc").value = getNut("Zinc");

        document.getElementById("nutritionLoading").style.display = "none";
    } catch(e) {
        console.error("Failed to fetch nutrition", e);
        document.getElementById("nutritionLoading").innerText = "Nutrition data unavailable";
        // Set default category if nutrition fetch fails
        document.getElementById("finalCategory").value = 'Pantry';
    }

    const rawAisle = document.getElementById("finalCategory").value;
    const days = guessExpiryFromAisle(rawAisle);
    const date = new Date();
    date.setDate(date.getDate() + days);
    document.getElementById("finalExpiry").value = date.toISOString().split('T')[0];

    const existingItem = householdInventory.find(i => i.name.toLowerCase() === item.name.toLowerCase());
    const unitSelect = document.getElementById("itemUnit");
    unitSelect.innerHTML = ""; 

    if (existingItem) {
        document.getElementById("existingAlert").style.display = "block";
        document.getElementById("existingInventoryId").value = existingItem.inventory_id || existingItem.ingredient_id;
        document.getElementById("currentStock").value = existingItem.quantity_amount;
        document.getElementById("amountLabel").innerText = "Add Amount";
        document.getElementById("submitBtn").innerText = "Update Stock";
        const opt = document.createElement("option");
        opt.value = existingItem.quantity_unit;
        opt.text = existingItem.quantity_unit;
        unitSelect.appendChild(opt);
        unitSelect.disabled = true; 
    } else {
        if (item.possibleUnits && item.possibleUnits.length > 0) {
            item.possibleUnits.forEach(u => {
                const opt = document.createElement("option");
                opt.value = u; opt.text = u;
                unitSelect.appendChild(opt);
            });
        } else {
            const opt = document.createElement("option");
            opt.value = "pcs"; opt.text = "pcs";
            unitSelect.appendChild(opt);
        }
    }
}

function guessExpiryFromAisle(aisle) {
    if (!aisle) return 30; 
    const a = aisle.toLowerCase();
    if (a.includes("milk") || a.includes("dairy")) return 14;
    if (a.includes("meat") || a.includes("seafood") || a.includes("poultry")) return 3;
    if (a.includes("produce") || a.includes("fruit") || a.includes("vegetable")) return 7; 
    if (a.includes("bakery") || a.includes("bread")) return 7;
    if (a.includes("canned") || a.includes("spices")) return 365;
    if (a.includes("frozen")) return 90;
    return 60; 
}

document.getElementById("addItemForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const submitBtn = document.getElementById("submitBtn");
    submitBtn.disabled = true;

    const inventoryId = document.getElementById("existingInventoryId").value;
    const inputAmount = parseFloat(document.getElementById("itemAmount").value);
    const unit = document.getElementById("itemUnit").value;
    const expiry = document.getElementById("finalExpiry").value;
    
    const image = document.getElementById("finalImage").value;
    const category = document.getElementById("finalCategory").value; 
    
    if (inventoryId) {
        const currentStock = parseFloat(document.getElementById("currentStock").value);
        const newTotal = currentStock + inputAmount;
        const payload = { quantityAmount: newTotal, quantityUnit: unit, expiryDate: expiry };

        try {
            const res = await fetch(`${API_URL}/ingredients/${inventoryId}`, {
                method: "PUT", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if(res.ok) { closeModal(); fetchStats(); }
            else alert("Failed to update.");
        } catch(err) { console.error(err); }

    } else {
        const payload = {
            householdId: currentUser.houseId,
            userId: currentUser.userId,
            name: document.getElementById("finalName").value,
            image: image, 
            quantityAmount: inputAmount,
            quantityUnit: unit,
            category: category,
            expiryDate: expiry,
            nutrition: {
                calories: document.getElementById("finalCal").value,
                protein: document.getElementById("finalProtein").value,
                carbs: document.getElementById("finalCarbs").value,
                fat: document.getElementById("finalFat").value,
                fiber: document.getElementById("finalFiber").value,
                sugar: document.getElementById("finalSugar").value,
                sodium: document.getElementById("finalSodium").value,
                cholesterol: document.getElementById("finalCholesterol").value,
                vitamin_a: document.getElementById("finalVitA").value,
                vitamin_c: document.getElementById("finalVitC").value,
                vitamin_d: document.getElementById("finalVitD").value,
                vitamin_b12: document.getElementById("finalVitB12").value,
                calcium: document.getElementById("finalCalcium").value,
                iron: document.getElementById("finalIron").value,
                magnesium: document.getElementById("finalMagnesium").value,
                potassium: document.getElementById("finalPotassium").value,
                zinc: document.getElementById("finalZinc").value
            }
        };

        try {
            const res = await fetch(`${API_URL}/ingredients/add`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if(res.ok) { closeModal(); fetchStats(); }
            else alert("Failed to add.");
        } catch(err) { console.error(err); }
    }
    submitBtn.disabled = false;
});

function logout() {
    localStorage.clear(); sessionStorage.clear(); window.location.href = "../LoginPage/index.html";
}

// --- RECIPE SEARCH FUNCTIONALITY (NOW SECURE) ---
async function findRecipes() {
    if (!householdInventory || householdInventory.length === 0) {
        alert("Your pantry is empty! 🛒\n\nPlease add some ingredients first so we can find you a recipe.");
        return;
    }

    // Switch UI
    document.getElementById("inventorySection").style.display = 'none';
    document.getElementById("recipeSection").style.display = 'block';
    document.getElementById("recipeGrid").innerHTML = '<p style="grid-column: 1/-1; text-align:center; color:#666; font-style:italic;">Searching for recipes...</p>';

    try {
        // ✅ NOW CALLS YOUR BACKEND (API key is hidden)
        const res = await fetch(`${API_URL}/recipes/find-by-ingredients`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ingredients: householdInventory.map(item => item.name),
                number: 9,
                ranking: 1
            })
        });

        if (!res.ok) {
            throw new Error('Recipe search failed');
        }

        const recipes = await res.json();
        renderRecipes(recipes);
    } catch (e) {
        console.error(e);
        document.getElementById("recipeGrid").innerHTML = '<p style="color:#e53e3e; text-align:center;">Failed to fetch recipes.</p>';
    }
}

function renderRecipes(recipes) {
    const grid = document.getElementById("recipeGrid");
    grid.innerHTML = "";

    if (recipes.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align:center;">No recipes found for these ingredients.</p>';
        return;
    }

    recipes.forEach(recipe => {
        const card = `
            <div class="recipe-card" onclick="alert('Cooking instructions for ${recipe.title} coming in Phase 3!')">
                <img src="${recipe.image}" class="recipe-img" alt="${recipe.title}">
                <div class="recipe-content">
                    <div class="recipe-title">${recipe.title}</div>
                    <div class="recipe-meta">
                        <span class="used-badge">✔ Uses ${recipe.usedIngredientCount}</span>
                        <span class="missed-badge">✖ Missing ${recipe.missedIngredientCount}</span>
                    </div>
                </div>
            </div>
        `;
        grid.innerHTML += card;
    });
}

function showInventory() {
    document.getElementById("recipeSection").style.display = 'none';
    document.getElementById("inventorySection").style.display = 'block';
}