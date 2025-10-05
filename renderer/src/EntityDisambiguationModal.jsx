import React, { useState } from "react";
import "./styles.css";

function EntityDisambiguationModal({
  isOpen,
  onClose,
  onConfirm,
  extractedEntity,
  potentialMatches = [],
}) {
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [createNew, setCreateNew] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (createNew) {
      onConfirm(null, extractedEntity); // Create new entity
    } else if (selectedMatch) {
      onConfirm(selectedMatch, extractedEntity); // Use existing entity
    }
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content entity-disambiguation-modal">
        <div className="modal-header">
          <h3>Entity Disambiguation</h3>
          <button className="modal-close" onClick={handleCancel}>
            ×
          </button>
        </div>

        <div className="modal-body">
          <div className="extracted-entity">
            <h4>Extracted Entity:</h4>
            <div className="entity-card">
              <span className="entity-name">{extractedEntity.name}</span>
              <span className="entity-type">{extractedEntity.type}</span>
            </div>
          </div>

          <div className="potential-matches">
            <h4>Potential Matches:</h4>

            {potentialMatches.length > 0 ? (
              <div className="matches-list">
                {potentialMatches.map((match, index) => (
                  <div
                    key={match.id}
                    className={`match-option ${
                      selectedMatch?.id === match.id ? "selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedMatch(match);
                      setCreateNew(false);
                    }}
                  >
                    <div className="match-info">
                      <span className="match-name">{match.name}</span>
                      <span className="match-type">{match.type}</span>
                      {match.canonical_name &&
                        match.canonical_name !== match.name && (
                          <span className="match-canonical">
                            Canonical: {match.canonical_name}
                          </span>
                        )}
                      {match.aliases && (
                        <span className="match-aliases">
                          Aliases: {match.aliases}
                        </span>
                      )}
                    </div>
                    <div className="match-stats">
                      <span className="match-mentions">
                        {match.mention_count || 0} mentions
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-matches">
                <p>No existing entities found that match this name.</p>
              </div>
            )}

            <div
              className={`match-option create-new ${
                createNew ? "selected" : ""
              }`}
              onClick={() => {
                setCreateNew(true);
                setSelectedMatch(null);
              }}
            >
              <div className="match-info">
                <span className="match-name">Create New Entity</span>
                <span className="match-type">New {extractedEntity.type}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={handleCancel}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={!selectedMatch && !createNew}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

export default EntityDisambiguationModal;
