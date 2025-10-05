const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const { fileURLToPath } = require("url");
const { dirname, join } = require("path");
const Store = require("electron-store");
const { initDatabase } = require("./db.js");

const __dirname = __dirname || require("path").dirname(process.execPath);

// Initialize settings store
const store = new Store();

let mainWindow;

function createWindow() {
  // Get saved window settings or use defaults
  const windowState = store.get("windowState", {
    width: 1200,
    height: 800,
    x: undefined,
    y: undefined,
  });

  mainWindow = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(__dirname, "preload.js"),
    },
    titleBarStyle: "hiddenInset",
    show: false,
  });

  // Load the app
  const isDev = process.env.NODE_ENV === "development";
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, "../dist/index.html"));
  }

  // Show window when ready
  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  // Save window state on close
  mainWindow.on("close", () => {
    const bounds = mainWindow.getBounds();
    store.set("windowState", {
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
    });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// App event handlers
app.whenReady().then(async () => {
  // Initialize database
  await initDatabase();

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// IPC handlers for file operations
ipcMain.handle("save-entry", async (event, { date, content }) => {
  try {
    const fs = require("fs/promises");
    const path = require("path");

    const entriesDir = path.join(__dirname, "../data/entries");
    await fs.mkdir(entriesDir, { recursive: true });

    const filename = `${date}.md`;
    const filepath = path.join(entriesDir, filename);

    await fs.writeFile(filepath, content, "utf8");

    return { success: true, filepath };
  } catch (error) {
    console.error("Error saving entry:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("load-entry", async (event, date) => {
  try {
    const fs = require("fs/promises");
    const path = require("path");

    const filepath = path.join(__dirname, "../data/entries", `${date}.md`);

    try {
      const content = await fs.readFile(filepath, "utf8");
      return { success: true, content };
    } catch (readError) {
      if (readError.code === "ENOENT") {
        return { success: true, content: "" };
      }
      throw readError;
    }
  } catch (error) {
    console.error("Error loading entry:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("list-entries", async () => {
  try {
    const fs = require("fs/promises");
    const path = require("path");

    const entriesDir = path.join(__dirname, "../data/entries");
    await fs.mkdir(entriesDir, { recursive: true });

    const files = await fs.readdir(entriesDir);
    const entries = files
      .filter((file) => file.endsWith(".md"))
      .map((file) => file.replace(".md", ""))
      .sort()
      .reverse();

    return { success: true, entries };
  } catch (error) {
    console.error("Error listing entries:", error);
    return { success: false, error: error.message };
  }
});

// IPC handlers for settings
ipcMain.handle("get-setting", (event, key) => {
  return store.get(key);
});

ipcMain.handle("set-setting", (event, key, value) => {
  store.set(key, value);
  return true;
});

// IPC handlers for database operations
ipcMain.handle("save-entities", async (event, { entryId, entities }) => {
  try {
    const { saveEntities } = require("./db.js");
    await saveEntities(entryId, entities);
    return { success: true };
  } catch (error) {
    console.error("Error saving entities:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-entity-mentions", async (event, entity) => {
  try {
    const { getEntityMentions } = require("./db.js");
    const mentions = await getEntityMentions(entity);
    return { success: true, mentions };
  } catch (error) {
    console.error("Error getting entity mentions:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("merge-entities", async (event, { fromEntity, toEntity }) => {
  try {
    const { mergeEntities } = require("./db.js");
    await mergeEntities(fromEntity, toEntity);
    return { success: true };
  } catch (error) {
    console.error("Error merging entities:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("search-entities", async (event, query) => {
  try {
    const { searchEntities } = require("./db.js");
    const results = await searchEntities(query);
    return { success: true, results };
  } catch (error) {
    console.error("Error searching entities:", error);
    return { success: false, error: error.message };
  }
});
