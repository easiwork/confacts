import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import EntityLinker from "./EntityLinker";

function Editor({
  currentDate,
  entries,
  theme,
  onDateChange,
  onSave,
  onEntityClick,
}) {
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("edit"); // 'edit' or 'preview'
  const [processedContent, setProcessedContent] = useState("");
  const textareaRef = useRef(null);

  useEffect(() => {
    loadEntry(currentDate);
  }, [currentDate]);

  // Set up global click handler and process content for entity links
  useEffect(() => {
    window.onEntityClick = onEntityClick;

    const processContent = async () => {
      if (content) {
        const processed = await EntityLinker.processContent(
          content,
          onEntityClick,
          theme
        );
        setProcessedContent(processed);
      } else {
        setProcessedContent("");
      }
    };

    processContent();

    return () => {
      window.onEntityClick = null;
    };
  }, [content, onEntityClick, theme]);

  const loadEntry = async (date) => {
    setLoading(true);
    try {
      const result = await window.electronAPI.loadEntry(date);
      if (result.success) {
        setContent(result.content);
      }
    } catch (error) {
      console.error("Error loading entry:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveEntry = async () => {
    if (saving) return;

    setSaving(true);
    try {
      await onSave(currentDate, content);
    } catch (error) {
      console.error("Error saving entry:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleContentChange = (e) => {
    setContent(e.target.value);
  };

  const handleKeyDown = (e) => {
    // Auto-save on Ctrl+S or Cmd+S
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      saveEntry();
    }
  };

  const handleDateChange = (e) => {
    onDateChange(e.target.value);
  };

  const previousDate = () => {
    const current = new Date(currentDate);
    current.setDate(current.getDate() - 1);
    onDateChange(current.toISOString().split("T")[0]);
  };

  const nextDate = () => {
    const current = new Date(currentDate);
    current.setDate(current.getDate() + 1);
    onDateChange(current.toISOString().split("T")[0]);
  };

  const today = () => {
    onDateChange(new Date().toISOString().split("T")[0]);
  };

  return (
    <div className="editor-panel">
      <div className={`editor-header ${theme}`}>
        <div className="editor-tabs">
          <button
            className={`editor-tab ${
              activeTab === "edit" ? "active" : ""
            } ${theme}`}
            onClick={() => setActiveTab("edit")}
          >
            ✏️ Edit
          </button>
          <button
            className={`editor-tab ${
              activeTab === "preview" ? "active" : ""
            } ${theme}`}
            onClick={() => setActiveTab("preview")}
          >
            👁️ Preview
          </button>
          <button
            className={`editor-tab ${
              activeTab === "split" ? "active" : ""
            } ${theme}`}
            onClick={() => setActiveTab("split")}
          >
            📄 Split
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <button className="btn btn-secondary" onClick={previousDate}>
            ←
          </button>
          <input
            type="date"
            value={currentDate}
            onChange={handleDateChange}
            className="form-input"
            style={{ width: "auto", margin: 0 }}
          />
          <button className="btn btn-secondary" onClick={nextDate}>
            →
          </button>
          <button className="btn btn-secondary" onClick={today}>
            Today
          </button>
          <button
            className={`btn ${saving ? "btn-secondary" : "btn-success"}`}
            onClick={saveEntry}
            disabled={saving}
          >
            {saving ? "💾 Saving..." : "💾 Save"}
          </button>
        </div>
      </div>

      <div className="editor-content">
        {activeTab === "edit" && (
          <div className="editor-pane">
            <div className={`pane-header ${theme}`}>Markdown Editor</div>
            <textarea
              ref={textareaRef}
              className={`editor-textarea ${theme}`}
              value={content}
              onChange={handleContentChange}
              onKeyDown={handleKeyDown}
              placeholder="Start writing your journal entry..."
              disabled={loading}
            />
          </div>
        )}

        {activeTab === "preview" && (
          <div className="editor-pane">
            <div className={`pane-header ${theme}`}>Preview</div>
            <div className={`preview-content ${theme}`}>
              {loading ? (
                <div className="text-center text-muted">Loading...</div>
              ) : (
                <div
                  dangerouslySetInnerHTML={{ __html: processedContent }}
                  style={{ lineHeight: "1.6" }}
                />
              )}
            </div>
          </div>
        )}

        {activeTab === "split" && (
          <>
            <div className="editor-pane">
              <div className={`pane-header ${theme}`}>Markdown Editor</div>
              <textarea
                ref={textareaRef}
                className={`editor-textarea ${theme}`}
                value={content}
                onChange={handleContentChange}
                onKeyDown={handleKeyDown}
                placeholder="Start writing your journal entry..."
                disabled={loading}
              />
            </div>
            <div className="editor-pane">
              <div className={`pane-header ${theme}`}>Preview</div>
              <div className={`preview-content ${theme}`}>
                {loading ? (
                  <div className="text-center text-muted">Loading...</div>
                ) : (
                  <div
                    dangerouslySetInnerHTML={{ __html: processedContent }}
                    style={{ lineHeight: "1.6" }}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Editor;
