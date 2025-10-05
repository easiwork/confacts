import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import EntityLinker from "./EntityLinker";
import "./styles.css";

function Editor({ content, onChange, onEntityClick, theme }) {
  const [previewContent, setPreviewContent] = useState("");
  const [entities, setEntities] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const textareaRef = useRef(null);
  const entityLinker = useRef(new EntityLinker());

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
      // Extract entities from the text
      const extractedEntities =
        entityLinker.current.processTextWithPositions(text);

      // Get existing entities from database for linking
      const existingEntities = await getAllExistingEntities();

      // Link entities to existing ones
      const linkedEntities = await entityLinker.current.linkEntities(
        extractedEntities,
        existingEntities
      );

      setEntities(linkedEntities);

      // Generate preview content with entity links
      const processedContent = generatePreviewWithLinks(text, linkedEntities);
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

  const generatePreviewWithLinks = (text, entities) => {
    let processedText = text;

    // Sort entities by position (descending) to avoid index shifting
    const sortedEntities = [...entities].sort((a, b) => b.start - a.start);

    sortedEntities.forEach((entity) => {
      const before = processedText.substring(0, entity.start);
      const after = processedText.substring(entity.end);
      const entityText = processedText.substring(entity.start, entity.end);

      // Create clickable link
      const link = `[${entityText}](entity://${entity.name}|${entity.type})`;
      processedText = before + link + after;
    });

    return processedText;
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

  const handleEntityLinkClick = (e, entityName, entityType) => {
    e.preventDefault();

    // Find the entity in our entities list
    const entity = entities.find(
      (e) => e.name === entityName && e.type === entityType
    );

    if (entity) {
      onEntityClick(entity);
    }
  };

  // Custom renderer for markdown links that handles entity links
  const customRenderers = {
    link: ({ href, children, ...props }) => {
      if (href && href.startsWith("entity://")) {
        const [, entityName, entityType] = href.split("|");
        return (
          <a
            href="#"
            onClick={(e) => handleEntityLinkClick(e, entityName, entityType)}
            className="entity-link"
            data-entity-name={entityName}
            data-entity-type={entityType}
            {...props}
          >
            {children}
          </a>
        );
      }
      return (
        <a href={href} {...props}>
          {children}
        </a>
      );
    },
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
          <div className="preview-content">
            {previewContent ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={customRenderers}
              >
                {previewContent}
              </ReactMarkdown>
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
