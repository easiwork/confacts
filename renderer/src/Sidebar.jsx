import React, { useState, useEffect } from "react";
import "./styles.css";

function Sidebar({
  selectedEntity,
  onClose,
  onEntitySelect,
  onMentionClick,
  width,
  onResize,
  theme,
}) {
  const [entityMentions, setEntityMentions] = useState([]);
  const [allEntities, setAllEntities] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showAliasManager, setShowAliasManager] = useState(false);
  const [newAlias, setNewAlias] = useState("");

  useEffect(() => {
    if (selectedEntity) {
      loadEntityMentions(selectedEntity);
    } else {
      loadAllEntities();
    }
  }, [selectedEntity]);

  const loadEntityMentions = async (entity) => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.getEntityMentions(entity.name);
        if (result.success) {
          setEntityMentions(result.mentions);
        } else {
          console.error("Failed to load entity mentions:", result.error);
          setEntityMentions([]);
        }
      } else {
        // Browser mode - no data available
        setEntityMentions([]);
      }
    } catch (error) {
      console.error("Failed to load entity mentions:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadAllEntities = async () => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.getAllEntities();
        console.log("Sidebar: getAllEntities result:", result);
        if (result.success) {
          console.log("Sidebar: Setting entities:", result.entities);
          setAllEntities(result.entities);
        } else {
          console.error("Failed to load entities:", result.error);
          setAllEntities([]);
        }
      } else {
        // Browser mode - no data available
        console.log("Sidebar: Browser mode - no electronAPI");
        setAllEntities([]);
      }
    } catch (error) {
      console.error("Failed to load entities:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEntityClick = (entity) => {
    onEntitySelect(entity);
  };

  const handleAddAlias = async () => {
    if (!newAlias.trim() || !selectedEntity) return;

    try {
      // This would save to database
      console.log(
        `Adding alias "${newAlias}" to entity "${selectedEntity.name}"`
      );
      setNewAlias("");
      setShowAliasManager(false);
      // Reload entity mentions to show updated aliases
      loadEntityMentions(selectedEntity);
    } catch (error) {
      console.error("Failed to add alias:", error);
    }
  };

  const handleMergeEntities = async (sourceEntity, targetEntity) => {
    try {
      // This would merge in database
      console.log(`Merging "${sourceEntity.name}" into "${targetEntity.name}"`);
      // Reload data
      if (selectedEntity) {
        loadEntityMentions(selectedEntity);
      } else {
        loadAllEntities();
      }
    } catch (error) {
      console.error("Failed to merge entities:", error);
    }
  };

  const filteredEntities = allEntities.filter((entity) =>
    entity.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getEntityTypeIcon = (type) => {
    switch (type) {
      case "person":
        return "👤";
      case "place":
        return "📍";
      case "organization":
        return "🏢";
      case "media":
        return "📚";
      default:
        return "🏷️";
    }
  };

  return (
    <div className="sidebar" style={{ width: `${width}px` }}>
      <div className="sidebar-header">
        <div className="sidebar-title">
          {selectedEntity ? (
            <div className="entity-header">
              <button
                onClick={() => onEntitySelect(null)}
                className="back-button"
                title="Back to all entities"
              >
                ←
              </button>
              <span className="entity-icon">
                {getEntityTypeIcon(selectedEntity.type)}
              </span>
              <span className="entity-name">{selectedEntity.name}</span>
            </div>
          ) : (
            <span>All Entities</span>
          )}
        </div>
        <button onClick={onClose} className="close-button">
          ×
        </button>
      </div>

      <div className="sidebar-content">
        {selectedEntity ? (
          <div className="entity-details">
            <div className="entity-info">
              <div className="entity-type">{selectedEntity.type}</div>
              <div className="entity-actions">
                <button
                  onClick={() => setShowAliasManager(!showAliasManager)}
                  className="action-button"
                >
                  Manage Aliases
                </button>
              </div>
            </div>

            {showAliasManager && (
              <div className="alias-manager">
                <div className="alias-input">
                  <input
                    type="text"
                    value={newAlias}
                    onChange={(e) => setNewAlias(e.target.value)}
                    placeholder="Add new alias..."
                    onKeyPress={(e) => e.key === "Enter" && handleAddAlias()}
                  />
                  <button onClick={handleAddAlias} className="add-button">
                    Add
                  </button>
                </div>
              </div>
            )}

            <div className="mentions-section">
              <h4>Previous Mentions</h4>
              {isLoading ? (
                <div className="loading">Loading mentions...</div>
              ) : entityMentions.length > 0 ? (
                <div className="mentions-list">
                  {entityMentions.map((mention) => (
                    <div
                      key={mention.id}
                      className="mention-item clickable"
                      onClick={() =>
                        onMentionClick && onMentionClick(mention.date)
                      }
                      title="Click to load this entry"
                    >
                      <div className="mention-date">
                        {formatDate(mention.date)}
                      </div>
                      <div className="mention-title">{mention.title}</div>
                      <div className="mention-context">{mention.context}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-mentions">No previous mentions found.</div>
              )}
            </div>
          </div>
        ) : (
          <div className="entities-list">
            <div className="search-box">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search entities..."
                className="search-input"
              />
            </div>

            {isLoading ? (
              <div className="loading">Loading entities...</div>
            ) : (
              <div className="entities-grid">
                {filteredEntities.map((entity) => {
                  console.log("Rendering entity:", entity);
                  return (
                    <div
                      key={entity.id}
                      className="entity-card"
                      onClick={() => handleEntityClick(entity)}
                    >
                      <div className="entity-card-header">
                        <span className="entity-icon">
                          {getEntityTypeIcon(entity.type)}
                        </span>
                        <span className="entity-name">
                          {entity.name || "No Name"}
                        </span>
                      </div>
                      <div className="entity-card-footer">
                        <span className="entity-type">
                          {entity.type || "Unknown"}
                        </span>
                        <span className="mention-count">
                          {entity.mention_count || 0} mentions
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredEntities.length === 0 && !isLoading && (
              <div className="no-entities">
                No entities found matching "{searchTerm}".
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className="sidebar-resize-handle"
        onMouseDown={(e) => {
          const startX = e.clientX;
          const startWidth = width;

          const handleMouseMove = (e) => {
            const newWidth = startWidth + (e.clientX - startX);
            if (newWidth >= 200 && newWidth <= 600) {
              onResize(newWidth);
            }
          };

          const handleMouseUp = () => {
            document.removeEventListener("mousemove", handleMouseMove);
            document.removeEventListener("mouseup", handleMouseUp);
          };

          document.addEventListener("mousemove", handleMouseMove);
          document.addEventListener("mouseup", handleMouseUp);
        }}
      />
    </div>
  );
}

export default Sidebar;
