const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs").promises;
const DatabaseManager = require("./db");
const Store = require("electron-store");

// Initialize electron-store for settings
const store = new Store();

let mainWindow;
let db;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: store.get("windowWidth", 1200),
    height: store.get("windowHeight", 800),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
      enableRemoteModule: false,
    },
    // titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 20, y: 20 },
    show: false,
  });

  // Load the app
  // In development mode (when running npm run dev), always use the dev server
  if (process.env.NODE_ENV !== "production") {
    console.log("Loading development URL: http://localhost:5173");
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    console.log("Loading production file");
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  // Show window when ready
  mainWindow.once("ready-to-show", () => {
    console.log("Window ready to show");
    mainWindow.show();
  });

  // Fallback: show window after 3 seconds even if ready-to-show doesn't fire
  setTimeout(() => {
    if (mainWindow && !mainWindow.isVisible()) {
      console.log("Fallback: showing window after timeout");
      mainWindow.show();
    }
  }, 3000);

  // Add error handling for page load
  mainWindow.webContents.on(
    "did-fail-load",
    (event, errorCode, errorDescription, validatedURL) => {
      console.error("Failed to load:", errorDescription, "URL:", validatedURL);
    }
  );

  mainWindow.webContents.on("did-finish-load", () => {
    console.log("Page finished loading");
  });

  // Save window size on close
  mainWindow.on("resize", () => {
    const [width, height] = mainWindow.getSize();
    store.set("windowWidth", width);
    store.set("windowHeight", height);
  });

  // Initialize database
  try {
    db = new DatabaseManager();
    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
  }
}

// App event handlers
app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Function to find potential entity matches for disambiguation
async function findPotentialMatches(entityName, entityType) {
  try {
    const allEntities = db.getAllEntities();
    const potentialMatches = [];

    // Find exact matches
    const exactMatches = allEntities.filter(
      (e) =>
        e.name.toLowerCase() === entityName.toLowerCase() ||
        e.canonical_name?.toLowerCase() === entityName.toLowerCase()
    );

    // Find alias matches
    const aliasMatches = allEntities.filter((e) => {
      if (e.aliases) {
        const aliases = e.aliases.split("|");
        return aliases.some(
          (alias) => alias.toLowerCase() === entityName.toLowerCase()
        );
      }
      return false;
    });

    // Find fuzzy matches (similar names)
    const fuzzyMatches = allEntities.filter((e) => {
      const similarity = calculateSimilarity(
        entityName.toLowerCase(),
        e.name.toLowerCase()
      );
      return similarity > 0.6; // 60% similarity threshold
    });

    // Combine and deduplicate matches
    const allMatches = [...exactMatches, ...aliasMatches, ...fuzzyMatches];
    const uniqueMatches = allMatches.filter(
      (match, index, self) => index === self.findIndex((m) => m.id === match.id)
    );

    // Add mention counts
    for (const match of uniqueMatches) {
      const mentions = db.getEntityMentions(match.id);
      match.mention_count = mentions.length;
    }

    return uniqueMatches;
  } catch (error) {
    console.error("Error finding potential matches:", error);
    return [];
  }
}

// Simple string similarity calculation
function calculateSimilarity(str1, str2) {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;

  if (longer.length === 0) return 1.0;

  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

// Levenshtein distance calculation
function levenshteinDistance(str1, str2) {
  const matrix = [];

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[str2.length][str1.length];
}

// IPC handler for entity disambiguation
ipcMain.handle(
  "get-entity-matches",
  async (event, { entityName, entityType }) => {
    try {
      const matches = await findPotentialMatches(entityName, entityType);
      return { success: true, matches };
    } catch (error) {
      console.error("Error getting entity matches:", error);
      return { success: false, error: error.message };
    }
  }
);

// IPC handlers for file operations
ipcMain.handle("save-entry", async (event, { date, content }) => {
  try {
    const filename = `${date}.md`;
    const filepath = path.join(__dirname, "../data/entries", filename);

    // Ensure directory exists
    await fs.mkdir(path.dirname(filepath), { recursive: true });

    // Write file
    await fs.writeFile(filepath, content, "utf8");

    // Extract entities and save to database
    if (db) {
      const entities = await extractEntities(content, date);
      console.log(
        `Extracted ${entities.length} entities for entry ${date}:`,
        entities.map((e) => e.entity)
      );

      // Save entry to database first
      const entryResult = db.saveEntry(date, "", content);

      // Get the entry ID (either from insert or existing entry)
      let entryId;
      if (entryResult.lastInsertRowid) {
        entryId = entryResult.lastInsertRowid;
      } else {
        // If it was an existing entry, get its ID
        const existingEntry = db.getEntry(date);
        entryId = existingEntry ? existingEntry.id : null;
      }

      // Save entities and link them to the entry
      if (entryId) {
        // Get all existing entities for fuzzy matching
        const allExistingEntities = db.getAllEntities();

        for (const entity of entities) {
          // Check if entity already exists (by name or alias)
          let existingEntity = db.findEntityByName(entity.entity, entity.type);

          let entityId;
          if (existingEntity) {
            // Use existing entity
            entityId = existingEntity.id;
            console.log(
              `Using existing entity: ${entity.entity} -> ${existingEntity.name} (ID: ${entityId})`
            );

            // Add as alias if it's different from the canonical name
            if (
              entity.entity.toLowerCase() !== existingEntity.name.toLowerCase()
            ) {
              try {
                db.addEntityAlias(entityId, entity.entity);
                console.log(
                  `Added alias: ${entity.entity} for entity ${existingEntity.name}`
                );
              } catch (error) {
                // Alias might already exist, that's okay
                console.log(
                  `Alias ${entity.entity} already exists for entity ${existingEntity.name}`
                );
              }
            }
          } else {
            // Create new entity with canonical name
            const entityResult = db.saveEntity(
              entity.entity,
              entity.type,
              entity.entity
            );
            entityId = entityResult.id || entityResult.lastInsertRowid;
            console.log(
              `Created new entity: ${entity.entity} (ID: ${entityId})`
            );
          }

          if (entityId) {
            // Link the mention to the entry
            db.linkEntryToEntity(
              entryId,
              entityId,
              entity.entity, // mention_text
              entity.context // context (sentence)
            );
          }
        }
      }

      console.log(`Saved ${entities.length} entities for entry ${date}`);

      // Debug: Check if entities were actually saved
      const allEntities = db.getAllEntities();
      console.log(`Total entities in database: ${allEntities.length}`);
      if (allEntities.length > 0) {
        console.log("Sample entities:", allEntities.slice(0, 3));
      }
    }

    return { success: true };
  } catch (error) {
    console.error("Error saving entry:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("load-entry", async (event, date) => {
  try {
    const filename = `${date}.md`;
    const filepath = path.join(__dirname, "../data/entries", filename);

    const content = await fs.readFile(filepath, "utf8");
    return { success: true, content };
  } catch (error) {
    if (error.code === "ENOENT") {
      return { success: true, content: "" };
    }
    console.error("Error loading entry:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-entries", async (event) => {
  try {
    const entriesDir = path.join(__dirname, "../data/entries");
    const files = await fs.readdir(entriesDir);

    const entries = files
      .filter((file) => file.endsWith(".md"))
      .map((file) => file.replace(".md", ""))
      .sort()
      .reverse();

    return { success: true, entries };
  } catch (error) {
    console.error("Error getting entries:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-entity-mentions", async (event, entity) => {
  try {
    if (!db) {
      return { success: false, error: "Database not initialized" };
    }
    // Find entity by name first
    const entityRecord = db.findEntityByName(entity);
    if (!entityRecord) {
      return { success: true, mentions: [] };
    }
    const mentions = db.getEntityMentions(entityRecord.id);
    return { success: true, mentions };
  } catch (error) {
    console.error("Error getting entity mentions:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("merge-entities", async (event, { fromEntity, toEntity }) => {
  try {
    if (!db) {
      return { success: false, error: "Database not initialized" };
    }
    // Find entities by name
    const fromEntityRecord = db.findEntityByName(fromEntity);
    const toEntityRecord = db.findEntityByName(toEntity);

    if (!fromEntityRecord || !toEntityRecord) {
      return { success: false, error: "One or both entities not found" };
    }

    db.mergeEntities(fromEntityRecord.id, toEntityRecord.id);
    return { success: true };
  } catch (error) {
    console.error("Error merging entities:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-settings", async (event) => {
  return {
    theme: store.get("theme", "light"),
    windowWidth: store.get("windowWidth", 1200),
    windowHeight: store.get("windowHeight", 800),
  };
});

ipcMain.handle("save-settings", async (event, settings) => {
  Object.entries(settings).forEach(([key, value]) => {
    store.set(key, value);
  });
  return { success: true };
});

ipcMain.handle("get-all-entities", async (event) => {
  try {
    if (!db) {
      return { success: false, error: "Database not initialized" };
    }
    const entities = db.getAllEntities();
    console.log("Main: getAllEntities returning:", entities);
    return { success: true, entities };
  } catch (error) {
    console.error("Error getting all entities:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-entities", async (event, query) => {
  try {
    if (!db) {
      return { success: false, error: "Database not initialized" };
    }
    // Simple search implementation - get all entities and filter
    const allEntities = db.getAllEntities();
    const filteredEntities = allEntities.filter((entity) =>
      entity.name.toLowerCase().includes(query.toLowerCase())
    );
    return { success: true, entities: filteredEntities };
  } catch (error) {
    console.error("Error searching entities:", error);
    return { success: false, error: error.message };
  }
});

// IPC handler for real-time entity extraction
ipcMain.handle("extract-entities-realtime", async (event, content) => {
  try {
    if (!content || content.trim().length === 0) {
      return [];
    }

    console.log(
      "Extracting entities in real-time for content:",
      content.substring(0, 100) + "..."
    );
    const entities = await extractEntities(content, "realtime");
    console.log(
      `Real-time extraction found ${entities.length} entities:`,
      entities.map((e) => e.entity)
    );
    return entities;
  } catch (error) {
    console.error("Error in real-time entity extraction:", error);
    return [];
  }
});

// Fuzzy matching function for entity names
function findSimilarEntity(entityName, entityType, existingEntities) {
  const normalizedName = entityName.toLowerCase().trim();

  for (const existing of existingEntities) {
    const existingName = existing.name.toLowerCase().trim();

    // Exact match
    if (existingName === normalizedName) {
      return existing;
    }

    // Check if one name is contained in the other (for nicknames)
    if (
      existingName.includes(normalizedName) ||
      normalizedName.includes(existingName)
    ) {
      return existing;
    }

    // Check for common nickname patterns
    const nicknamePatterns = [
      { full: "nathaniel", short: "nate" },
      { full: "michael", short: "mike" },
      { full: "robert", short: "bob" },
      { full: "richard", short: "rick" },
      { full: "william", short: "bill" },
      { full: "james", short: "jim" },
      { full: "david", short: "dave" },
      { full: "christopher", short: "chris" },
      { full: "matthew", short: "matt" },
      { full: "andrew", short: "andy" },
      { full: "daniel", short: "dan" },
      { full: "benjamin", short: "ben" },
      { full: "alexander", short: "alex" },
      { full: "jonathan", short: "jon" },
      { full: "anthony", short: "tony" },
    ];

    for (const pattern of nicknamePatterns) {
      if (
        (existingName === pattern.full && normalizedName === pattern.short) ||
        (existingName === pattern.short && normalizedName === pattern.full)
      ) {
        return existing;
      }
    }
  }

  return null;
}

// Entity extraction function using Ollama
async function extractEntities(content, entryId) {
  try {
    const { Ollama } = require("ollama");
    const ollama = new Ollama({ host: "http://127.0.0.1:11434" });

    const sentences = content
      .split(/[.!?]+/)
      .filter((s) => s.trim().length > 0);

    // Helper function to find the sentence containing an entity
    const findSentenceContext = (entityText) => {
      for (const sentence of sentences) {
        if (sentence.toLowerCase().includes(entityText.toLowerCase())) {
          return sentence.trim();
        }
      }
      return null;
    };

    // Create a prompt for entity extraction
    const prompt = `Extract all proper nouns (people, places, organizations, and other named entities) from the following text. Return them as a JSON array with this exact format:

[
  {"name": "Entity Name", "type": "person|place|organization|other"},
  {"name": "Another Entity", "type": "person|place|organization|other"}
]

Text to analyze:
"${content}"

Only return the JSON array, no other text.`;

    console.log("Sending prompt to Ollama...");

    const response = await ollama.generate({
      model: "llama3.2",
      prompt: prompt,
      stream: false,
      options: {
        temperature: 0.1,
        top_p: 0.9,
      },
    });

    console.log("Ollama response:", response.response);

    // Parse the JSON response
    let extractedEntities = [];
    try {
      // Clean the response to extract just the JSON
      const jsonMatch = response.response.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        extractedEntities = JSON.parse(jsonMatch[0]);
      }
    } catch (parseError) {
      console.error("Error parsing Ollama response:", parseError);
      console.log("Raw response:", response.response);
      return [];
    }

    // Convert to our entity format
    const entities = extractedEntities.map((item) => {
      const context = findSentenceContext(item.name);
      return {
        entity: item.name.trim(),
        alias: item.name.trim(),
        type: item.type || "other",
        context: context || item.name.trim(),
        entryId,
      };
    });

    // Remove duplicates based on entity name and type
    const uniqueEntities = [];
    const seen = new Set();

    entities.forEach((entity) => {
      const key = `${entity.entity.toLowerCase()}_${entity.type}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueEntities.push(entity);
      }
    });

    console.log(
      `Ollama extracted ${uniqueEntities.length} entities:`,
      uniqueEntities.map((e) => e.entity)
    );
    return uniqueEntities;
  } catch (error) {
    console.error("Error extracting entities with Ollama:", error);

    // Fallback to simple regex-based extraction if Ollama fails
    console.log("Falling back to regex-based extraction...");
    return fallbackEntityExtraction(content, entryId);
  }
}

// Fallback entity extraction using regex patterns
function fallbackEntityExtraction(content, entryId) {
  const entities = [];
  const sentences = content.split(/[.!?]+/).filter((s) => s.trim().length > 0);

  const findSentenceContext = (entityText) => {
    for (const sentence of sentences) {
      if (sentence.toLowerCase().includes(entityText.toLowerCase())) {
        return sentence.trim();
      }
    }
    return null;
  };

  // Extract proper nouns (capitalized words that might be names)
  const properNounPattern = /\b[A-Z][a-z]+(?: [A-Z][a-z]+)*\b/g;
  let nounMatch;
  while ((nounMatch = properNounPattern.exec(content)) !== null) {
    const text = nounMatch[0];
    if (text && text.trim() && text.length > 2) {
      const context = findSentenceContext(text);
      entities.push({
        entity: text.trim(),
        alias: text.trim(),
        type: "person",
        context: context || text.trim(),
        entryId,
      });
    }
  }

  // Remove duplicates
  const uniqueEntities = [];
  const seen = new Set();
  entities.forEach((entity) => {
    const key = `${entity.entity.toLowerCase()}_${entity.type}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueEntities.push(entity);
    }
  });

  return uniqueEntities;
}
