import React, { useState, useEffect } from "react";

function Sidebar({ selectedEntity, theme, onClose, onMergeEntities }) {
  const [mentions, setMentions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");
  const [allEntities, setAllEntities] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (selectedEntity) {
      loadEntityMentions(selectedEntity);
    }
  }, [selectedEntity]);

  useEffect(() => {
    loadAllEntities();
  }, []);

  const loadEntityMentions = async (entity) => {
    setLoading(true);
    try {
      const result = await window.electronAPI.getEntityMentions(entity);
      if (result.success) {
        setMentions(result.mentions);
      }
    } catch (error) {
      console.error("Error loading entity mentions:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadAllEntities = async () => {
    try {
      const result = await window.electronAPI.getAllEntities();
      if (result.success) {
        setAllEntities(result.entities);
      }
    } catch (error) {
      console.error("Error loading all entities:", error);
    }
  };

  const handleMerge = async () => {
    if (!selectedEntity || !mergeTarget) return;

    try {
      await onMergeEntities(selectedEntity, mergeTarget);
      setMergeMode(false);
      setMergeTarget("");
      // Reload mentions
      await loadEntityMentions(selectedEntity);
    } catch (error) {
      console.error("Error merging entities:", error);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getContextColor = (context) => {
    const colors = {
      person: "#3498db",
      place: "#e74c3c",
      organization: "#2ecc71",
      general: "#95a5a6",
    };
    return colors[context] || colors.general;
  };

  const filteredEntities = allEntities.filter((entity) =>
    entity.entity.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={`sidebar ${theme}`}>
      <div className={`sidebar-header ${theme}`}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h3>Entity Explorer</h3>
          <button
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: "0.25rem 0.5rem", fontSize: "0.8rem" }}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="sidebar-content">
        {selectedEntity ? (
          <div>
            <div className="mb-2">
              <h4
                style={{
                  color: getContextColor("person"),
                  marginBottom: "0.5rem",
                }}
              >
                {selectedEntity}
              </h4>

              <div
                style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}
              >
                <button
                  className={`btn ${mergeMode ? "btn-danger" : "btn-primary"}`}
                  onClick={() => setMergeMode(!mergeMode)}
                  style={{ fontSize: "0.8rem", padding: "0.25rem 0.5rem" }}
                >
                  {mergeMode ? "Cancel Merge" : "Merge Entity"}
                </button>
              </div>

              {mergeMode && (
                <div className="mb-2">
                  <div className="form-group">
                    <label className="form-label">Merge with:</label>
                    <input
                      type="text"
                      className="form-input"
                      value={mergeTarget}
                      onChange={(e) => setMergeTarget(e.target.value)}
                      placeholder="Enter entity name to merge with"
                    />
                  </div>
                  <button
                    className="btn btn-success"
                    onClick={handleMerge}
                    disabled={!mergeTarget}
                    style={{ fontSize: "0.8rem", padding: "0.25rem 0.5rem" }}
                  >
                    Merge
                  </button>
                </div>
              )}
            </div>

            <div>
              <h5 className="mb-1">Mentions ({mentions.length})</h5>

              {loading ? (
                <div className="text-center text-muted">
                  Loading mentions...
                </div>
              ) : mentions.length === 0 ? (
                <div className="text-center text-muted">No mentions found</div>
              ) : (
                <div>
                  {mentions.map((mention, index) => (
                    <div key={index} className={`entity-mention ${theme}`}>
                      <div className={`mention-date ${theme}`}>
                        {formatDate(mention.entry_id)}
                      </div>
                      <div className="mention-snippet">{mention.context}</div>
                      <div
                        className="mention-context"
                        style={{ color: getContextColor(mention.context) }}
                      >
                        {mention.context}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="form-group">
              <label className="form-label">Search Entities</label>
              <input
                type="text"
                className="form-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for entities..."
              />
            </div>

            <div>
              <h5 className="mb-1">All Entities</h5>

              {filteredEntities.length === 0 ? (
                <div className="text-center text-muted">
                  {searchQuery ? "No entities found" : "No entities yet"}
                </div>
              ) : (
                <div>
                  {filteredEntities.map((entity, index) => (
                    <div
                      key={index}
                      className={`entity-mention ${theme}`}
                      onClick={() => loadEntityMentions(entity.entity)}
                      style={{ cursor: "pointer" }}
                    >
                      <div className="mention-snippet">{entity.entity}</div>
                      <div className={`mention-context ${theme}`}>
                        {entity.mention_count} mention
                        {entity.mention_count !== 1 ? "s" : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Sidebar;
