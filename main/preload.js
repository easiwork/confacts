const { contextBridge, ipcRenderer } = require("electron");

console.log("Preload script loaded successfully");

// Add a test property to verify the preload script is working
contextBridge.exposeInMainWorld("testPreload", "Preload script is working!");

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  saveEntry: (data) => ipcRenderer.invoke("save-entry", data),
  loadEntry: (date) => ipcRenderer.invoke("load-entry", date),
  getEntries: () => ipcRenderer.invoke("get-entries"),
  getEntityMentions: (entity) =>
    ipcRenderer.invoke("get-entity-mentions", entity),
  mergeEntities: (data) => ipcRenderer.invoke("merge-entities", data),
  getSettings: () => ipcRenderer.invoke("get-settings"),
  saveSettings: (settings) => ipcRenderer.invoke("save-settings", settings),
  getAllEntities: () => ipcRenderer.invoke("get-all-entities"),
  searchEntities: (query) => ipcRenderer.invoke("search-entities", query),
  getEntityMatches: (data) => ipcRenderer.invoke("get-entity-matches", data),
  extractEntitiesRealtime: (content) =>
    ipcRenderer.invoke("extract-entities-realtime", content),
});
