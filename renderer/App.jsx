import React, { useState, useEffect } from "react";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import EntityLinker from "./EntityLinker";

function App() {
  const [currentDate, setCurrentDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [entries, setEntries] = useState([]);
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [theme, setTheme] = useState("light");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    loadSettings();
    loadEntries();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await window.electronAPI.getSettings();
      setTheme(settings.theme);
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  };

  const loadEntries = async () => {
    try {
      const result = await window.electronAPI.getEntries();
      if (result.success) {
        setEntries(result.entries);
      }
    } catch (error) {
      console.error("Error loading entries:", error);
    }
  };

  const toggleTheme = async () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);

    try {
      await window.electronAPI.saveSettings({ theme: newTheme });
    } catch (error) {
      console.error("Error saving theme:", error);
    }
  };

  const handleEntityClick = async (entity) => {
    setSelectedEntity(entity);
    setSidebarOpen(true);
  };

  const handleSaveEntry = async (date, content) => {
    try {
      const result = await window.electronAPI.saveEntry({ date, content });
      if (result.success) {
        // Reload entries to get updated list
        await loadEntries();
      }
    } catch (error) {
      console.error("Error saving entry:", error);
    }
  };

  const handleMergeEntities = async (fromEntity, toEntity) => {
    try {
      const result = await window.electronAPI.mergeEntities({
        fromEntity,
        toEntity,
      });
      if (result.success) {
        // Refresh the sidebar if it's open
        if (selectedEntity) {
          setSelectedEntity({ ...selectedEntity, refresh: Date.now() });
        }
      }
    } catch (error) {
      console.error("Error merging entities:", error);
    }
  };

  return (
    <div className={`app ${theme}`}>
      <header className={`header ${theme}`}>
        <h1>Confacts Journal</h1>
        <div className="header-controls">
          <button
            className="btn"
            onClick={toggleTheme}
            title={
              theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"
            }
          >
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <button
            className="btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title={sidebarOpen ? "Hide Entity Sidebar" : "Show Entity Sidebar"}
          >
            {sidebarOpen ? "📝" : "🔗"}
          </button>
        </div>
      </header>

      <div className="main-content">
        <Editor
          currentDate={currentDate}
          entries={entries}
          theme={theme}
          onDateChange={setCurrentDate}
          onSave={handleSaveEntry}
          onEntityClick={handleEntityClick}
        />

        {sidebarOpen && (
          <Sidebar
            selectedEntity={selectedEntity}
            theme={theme}
            onClose={() => setSidebarOpen(false)}
            onMergeEntities={handleMergeEntities}
          />
        )}
      </div>
    </div>
  );
}

export default App;
