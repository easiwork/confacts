import React, { useState, useEffect } from "react";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import "./styles.css";

function App() {
  const [currentDate, setCurrentDate] = useState("");
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [theme, setTheme] = useState("light");
  const [sidebarWidth, setSidebarWidth] = useState(300);

  // Initialize app
  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Check if we're running in Electron
      if (window.electronAPI) {
        // Load settings
        const settings = await window.electronAPI.getSettings();
        setTheme(settings.theme || "light");
        setSidebarWidth(300); // Default sidebar width

        // Set current date
        const today = new Date().toISOString().split("T")[0];
        setCurrentDate(today);

        // Load today's entry
        await loadEntry(today);
      } else {
        // Running in browser - set defaults
        console.log("Running in browser mode");
        setTheme("light");
        setSidebarWidth(300);
        const today = new Date().toISOString().split("T")[0];
        setCurrentDate(today);
      }
    } catch (error) {
      console.error("Failed to initialize app:", error);
    }
  };

  const loadEntry = async (date) => {
    try {
      if (window.electronAPI) {
        // Load from file
        const fileResult = await window.electronAPI.loadEntry(date);
        if (fileResult.success) {
          setContent(fileResult.content || "");
          setTitle("");
        }
      } else {
        // Browser mode - load demo content
        setContent(
          "# Welcome to Confacts Journal\n\nThis is a demo entry. In Electron mode, your entries will be automatically saved and entities will be linked.\n\nTry writing about **John Smith** or visiting **New York**!"
        );
        setTitle("Demo Entry");
      }
    } catch (error) {
      console.error("Failed to load entry:", error);
    }
  };

  const saveEntry = async () => {
    try {
      if (window.electronAPI) {
        // Save entry (this will save to file and extract entities)
        const result = await window.electronAPI.saveEntry({
          date: currentDate,
          content: content,
        });
        if (!result.success) {
          console.error("Failed to save entry:", result.error);
          return;
        }

        console.log("Entry saved successfully");
      } else {
        // Browser mode - just log
        console.log("Browser mode: Entry would be saved here");
        alert("In Electron mode, your entry would be saved automatically!");
      }
    } catch (error) {
      console.error("Failed to save entry:", error);
    }
  };

  const handleDateChange = async (newDate) => {
    setCurrentDate(newDate);
    await loadEntry(newDate);
  };

  const handleEntityClick = (entity) => {
    setSelectedEntity(entity);
    setSidebarOpen(true);
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const toggleTheme = () => {
    const newTheme = theme === "light" ? "dark" : "light";
    setTheme(newTheme);
    if (window.electronAPI) {
      window.electronAPI.saveSettings({ theme: newTheme });
    }
  };

  const handleSidebarResize = (newWidth) => {
    setSidebarWidth(newWidth);
    if (window.electronAPI) {
      window.electronAPI.saveSettings({ sidebarWidth: newWidth });
    }
  };

  return (
    <div className={`app ${theme}`}>
      <div className="app-header">
        <div className="header-left">
          <h1>Confacts Journal</h1>
          <input
            type="date"
            value={currentDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="date-picker"
          />
        </div>
        <div className="header-right">
          <button onClick={toggleTheme} className="theme-toggle">
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <button onClick={saveEntry} className="save-button">
            Save
          </button>
          <button onClick={toggleSidebar} className="sidebar-toggle">
            {sidebarOpen ? "←" : "→"}
          </button>
        </div>
      </div>

      <div className="app-content">
        <div className="main-panel">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Entry title (optional)"
            className="title-input"
          />
          <Editor
            content={content}
            onChange={setContent}
            onEntityClick={handleEntityClick}
            theme={theme}
          />
        </div>

        {sidebarOpen && (
          <Sidebar
            selectedEntity={selectedEntity}
            onClose={() => setSidebarOpen(false)}
            onEntitySelect={setSelectedEntity}
            width={sidebarWidth}
            onResize={handleSidebarResize}
            theme={theme}
          />
        )}
      </div>
    </div>
  );
}

export default App;
