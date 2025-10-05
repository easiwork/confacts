import React, { useState, useEffect } from "react";
import Editor from "./Editor";
import Sidebar from "./Sidebar";
import EntityDisambiguationModal from "./EntityDisambiguationModal";
import "./styles.css";

function App() {
  const [currentDate, setCurrentDate] = useState("");
  const [content, setContent] = useState("");
  const [title, setTitle] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [theme, setTheme] = useState("light");
  const [sidebarWidth, setSidebarWidth] = useState(300);

  // Entity disambiguation state
  const [disambiguationModal, setDisambiguationModal] = useState({
    isOpen: false,
    extractedEntity: null,
    potentialMatches: [],
    onConfirm: null,
  });
  const [pendingEntities, setPendingEntities] = useState([]);
  const [currentEntityIndex, setCurrentEntityIndex] = useState(0);

  // Initialize app
  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Debug: Check what's available on window
      console.log("User agent:", navigator.userAgent);
      console.log("Window object keys:", Object.keys(window));
      console.log("testPreload available:", !!window.testPreload);
      console.log("testPreload value:", window.testPreload);
      console.log("electronAPI available:", !!window.electronAPI);
      console.log(
        "electronAPI methods:",
        window.electronAPI ? Object.keys(window.electronAPI) : "N/A"
      );
      console.log(
        "process object:",
        typeof process !== "undefined" ? Object.keys(process) : "N/A"
      );

      // Check if we're running in Electron (multiple ways to detect)
      const isElectron =
        window.electronAPI ||
        (navigator.userAgent && navigator.userAgent.includes("Electron")) ||
        (window.process &&
          window.process.versions &&
          window.process.versions.electron);

      console.log("Electron detection:", {
        electronAPI: !!window.electronAPI,
        userAgent: navigator.userAgent.includes("Electron"),
        process: !!(
          window.process &&
          window.process.versions &&
          window.process.versions.electron
        ),
        isElectron: isElectron,
      });

      if (isElectron) {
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
        console.log("Running in browser mode - electronAPI not available");
        console.log("Available window properties:", Object.keys(window));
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
      const isElectron =
        window.electronAPI ||
        (navigator.userAgent && navigator.userAgent.includes("Electron")) ||
        (window.process &&
          window.process.versions &&
          window.process.versions.electron);

      console.log(
        "saveEntry called - isElectron:",
        isElectron,
        "electronAPI available:",
        !!window.electronAPI
      );

      if (isElectron && window.electronAPI) {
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
        // Not in Electron or electronAPI not available
        console.log("Not in Electron mode or electronAPI not available");
        console.log(
          "isElectron:",
          isElectron,
          "electronAPI:",
          !!window.electronAPI
        );
        alert(
          "Error: Electron API not available. Please restart the app or check the console for details."
        );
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

  const handleMentionClick = async (date) => {
    // Load the entry for the clicked mention
    await handleDateChange(date);
    // Close the sidebar to show the loaded entry
    setSidebarOpen(false);
    setSelectedEntity(null);
  };

  // Entity disambiguation functions
  const processEntitiesWithDisambiguation = async (entities) => {
    if (!entities || entities.length === 0) return;

    setPendingEntities(entities);
    setCurrentEntityIndex(0);
    await processNextEntity();
  };

  const processNextEntity = async () => {
    if (currentEntityIndex >= pendingEntities.length) {
      // All entities processed, clear pending state
      setPendingEntities([]);
      setCurrentEntityIndex(0);
      return;
    }

    const entity = pendingEntities[currentEntityIndex];

    // Get potential matches for this entity
    if (window.electronAPI) {
      try {
        const result = await window.electronAPI.getEntityMatches({
          entityName: entity.entity,
          entityType: entity.type,
        });

        if (result.success && result.matches.length > 0) {
          // Show disambiguation modal
          setDisambiguationModal({
            isOpen: true,
            extractedEntity: entity,
            potentialMatches: result.matches,
            onConfirm: handleEntityDisambiguationConfirm,
          });
        } else {
          // No matches found, create new entity
          await handleEntityDisambiguationConfirm(null, entity);
        }
      } catch (error) {
        console.error("Error getting entity matches:", error);
        // Fallback: create new entity
        await handleEntityDisambiguationConfirm(null, entity);
      }
    } else {
      // Browser mode: create new entity
      await handleEntityDisambiguationConfirm(null, entity);
    }
  };

  const handleEntityDisambiguationConfirm = async (
    selectedMatch,
    extractedEntity
  ) => {
    // Close modal
    setDisambiguationModal({
      isOpen: false,
      extractedEntity: null,
      potentialMatches: [],
      onConfirm: null,
    });

    // Process the entity (this would normally save to database)
    console.log("Entity disambiguation result:", {
      extractedEntity,
      selectedMatch,
      action: selectedMatch ? "use_existing" : "create_new",
    });

    // Move to next entity
    setCurrentEntityIndex((prev) => prev + 1);
    setTimeout(() => processNextEntity(), 100);
  };

  const handleEntityDisambiguationCancel = () => {
    // Close modal and skip this entity
    setDisambiguationModal({
      isOpen: false,
      extractedEntity: null,
      potentialMatches: [],
      onConfirm: null,
    });

    // Move to next entity
    setCurrentEntityIndex((prev) => prev + 1);
    setTimeout(() => processNextEntity(), 100);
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
          <button
            onClick={() =>
              processEntitiesWithDisambiguation([
                {
                  entity: "Nathaniel",
                  type: "person",
                  context: "test context",
                },
                {
                  entity: "John Smith",
                  type: "person",
                  context: "test context",
                },
              ])
            }
            className="test-disambiguation-button"
            style={{
              marginRight: "8px",
              padding: "8px 12px",
              fontSize: "12px",
            }}
          >
            Test Disambiguation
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
            onMentionClick={handleMentionClick}
            width={sidebarWidth}
            onResize={handleSidebarResize}
            theme={theme}
          />
        )}
      </div>

      {/* Entity Disambiguation Modal */}
      <EntityDisambiguationModal
        isOpen={disambiguationModal.isOpen}
        onClose={handleEntityDisambiguationCancel}
        onConfirm={disambiguationModal.onConfirm}
        extractedEntity={disambiguationModal.extractedEntity}
        potentialMatches={disambiguationModal.potentialMatches}
      />
    </div>
  );
}

export default App;
