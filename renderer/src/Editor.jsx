import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import nlp from "compromise";
import "./styles.css";

function Editor({ content, onChange, onEntityClick, theme }) {
  const [previewContent, setPreviewContent] = useState("");
  const [entities, setEntities] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const textareaRef = useRef(null);

  // Process content for entity linking
  useEffect(() => {
    if (content) {
      processContentForEntities(content);
    } else {
      setPreviewContent("");
      setEntities([]);
    }
  }, [content]);

  const processContentForEntities = async (text) => {
    setIsProcessing(true);
    try {
      // Extract entities using compromise directly
      const doc = nlp(text);
      const extractedEntities = [];

      // Extract people
      const people = doc.people().out("array");
      people.forEach((person) => {
        if (person && person.trim()) {
          extractedEntities.push({
            name: person.trim(),
            type: "person",
            context: "person",
          });
        }
      });

      // Extract places
      const places = doc.places().out("array");
      places.forEach((place) => {
        if (place && place.trim()) {
          extractedEntities.push({
            name: place.trim(),
            type: "place",
            context: "place",
          });
        }
      });

      // Remove duplicates
      const uniqueEntities = [];
      const seen = new Set();
      extractedEntities.forEach((entity) => {
        const key = entity.name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          uniqueEntities.push(entity);
        }
      });

      setEntities(uniqueEntities);

      // Create clickable entities in the preview
      const processedContent = createClickableEntities(text, uniqueEntities);
      setPreviewContent(processedContent);
    } catch (error) {
      console.error("Error processing entities:", error);
      setPreviewContent(content);
    } finally {
      setIsProcessing(false);
    }
  };

  const getAllExistingEntities = async () => {
    // This would typically fetch from database
    // For now, return empty array - will be implemented when we connect to the database
    if (window.electronAPI) {
      // TODO: Implement database fetch
      return [];
    } else {
      // Browser mode - return empty array
      return [];
    }
  };

  const createClickableEntities = (text, entities) => {
    let processedText = text;

    // Sort entities by length (longest first) to avoid partial replacements
    const sortedEntities = [...entities].sort(
      (a, b) => b.name.length - a.name.length
    );

    sortedEntities.forEach((entity) => {
      // Create a regex that matches the entity name as a whole word
      const regex = new RegExp(
        `\\b${entity.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "gi"
      );

      // Replace with clickable span
      processedText = processedText.replace(
        regex,
        `<span class="entity-link" data-entity-name="${entity.name}" data-entity-type="${entity.type}">${entity.name}</span>`
      );
    });

    return processedText;
  };

  const handleEntityClick = (entityName, entityType) => {
    // Find the entity in our entities list
    const entity = entities.find(
      (ent) => ent.name === entityName && ent.type === entityType
    );

    if (entity) {
      onEntityClick(entity);
    } else {
      // Create a temporary entity object if not found in current entities
      const tempEntity = {
        name: entityName,
        type: entityType,
        context: entityType,
      };
      onEntityClick(tempEntity);
    }
  };

  const handleTextChange = (e) => {
    onChange(e.target.value);
  };

  const handleKeyDown = (e) => {
    // Auto-save on Ctrl+S
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      // Trigger save in parent component
      const saveEvent = new CustomEvent("saveEntry");
      window.dispatchEvent(saveEvent);
    }
  };

  return (
    <div className="editor-container">
      <div className="editor-panes">
        <div className="editor-pane">
          <div className="pane-header">
            <h3>Editor</h3>
            {isProcessing && (
              <span className="processing-indicator">
                Processing entities...
              </span>
            )}
          </div>
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Start writing your journal entry..."
            className="editor-textarea"
          />
        </div>

        <div className="preview-pane">
          <div className="pane-header">
            <h3>Preview</h3>
            <span className="entity-count">
              {entities.length} entities detected
            </span>
          </div>
          <div
            className="preview-content"
            onClick={(e) => {
              const entityLink = e.target.closest(".entity-link");
              if (entityLink) {
                e.preventDefault();
                const entityName = entityLink.dataset.entityName;
                const entityType = entityLink.dataset.entityType;
                handleEntityClick(entityName, entityType);
              }
            }}
          >
            {previewContent ? (
              <div dangerouslySetInnerHTML={{ __html: previewContent }} />
            ) : (
              <div className="preview-placeholder">
                Start typing to see your markdown preview here...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Editor;
