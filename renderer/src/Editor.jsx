import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./styles.css";

function Editor({ content, onChange, onEntityClick, theme }) {
  const [previewContent, setPreviewContent] = useState("");
  const [entities, setEntities] = useState([]);
  const textareaRef = useRef(null);

  // Process content for entity linking using simple regex patterns
  useEffect(() => {
    if (content) {
      processContentForEntities(content);
    } else {
      setPreviewContent("");
      setEntities([]);
    }
  }, [content]);

  const processContentForEntities = async (text) => {
    try {
      // Simple regex-based entity extraction for preview
      const extractedEntities = [];

      // Extract proper nouns (capitalized words that might be names)
      const properNounPattern = /\b[A-Z][a-z]+(?: [A-Z][a-z]+)*\b/g;
      let nounMatch;
      while ((nounMatch = properNounPattern.exec(text)) !== null) {
        const name = nounMatch[0];
        if (name && name.trim() && name.length > 2) {
          extractedEntities.push({
            name: name.trim(),
            type: "person", // Default to person for preview
            context: "preview",
          });
        }
      }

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
    }
  };

  const createClickableEntities = (text, entities) => {
    if (!entities || entities.length === 0) {
      return text;
    }

    // Sort entities by length (longest first) to avoid partial replacements
    const sortedEntities = [...entities].sort(
      (a, b) => b.name.length - a.name.length
    );

    // Use a more sophisticated approach to avoid overlapping replacements
    const replacements = [];

    sortedEntities.forEach((entity) => {
      const regex = new RegExp(
        `\\b${entity.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "gi"
      );

      let match;
      while ((match = regex.exec(text)) !== null) {
        // Check if this position is already covered by a longer entity
        const isOverlapping = replacements.some(
          (replacement) =>
            match.index >= replacement.start && match.index < replacement.end
        );

        if (!isOverlapping) {
          replacements.push({
            start: match.index,
            end: match.index + match[0].length,
            entity: entity,
            originalText: match[0],
          });
        }
      }
    });

    // Sort replacements by position (descending) to replace from end to start
    replacements.sort((a, b) => b.start - a.start);

    let processedText = text;
    replacements.forEach((replacement) => {
      const before = processedText.substring(0, replacement.start);
      const after = processedText.substring(replacement.end);
      const replacementHtml = `<span class="entity-link" data-entity-name="${replacement.entity.name}" data-entity-type="${replacement.entity.type}">${replacement.originalText}</span>`;

      processedText = before + replacementHtml + after;
    });

    return processedText;
  };

  const handleEntityClick = (entityName, entityType) => {
    // Create a temporary entity object for preview clicks
    const tempEntity = {
      name: entityName,
      type: entityType,
      context: "preview",
    };
    onEntityClick(tempEntity);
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
