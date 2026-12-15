import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  ArrowLeft,
  Bold,
  Italic,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  Check,
  FileText,
  Save,
  Pencil,
  Download,
} from "lucide-react";
import "./DocumentEditor.css";

function DocumentEditor({ document, onBack, onSave }) {
  const [saveStatus, setSaveStatus] = useState("Saved to database");
  const [saving, setSaving] = useState(false);
  const [, setEditorVersion] = useState(0);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(document.title || "Untitled Document");
  const autosaveTimerRef = useRef(null);
  const saveDocumentRef = useRef(null);
  const saveVersionRef = useRef(0);
  const saveInProgressRef = useRef(false);
  const saveAgainRef = useRef(false);

  const scheduleSave = () => {
    saveVersionRef.current += 1;
    setSaveStatus("Unsaved changes");

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = window.setTimeout(
      () => saveDocumentRef.current?.(),
      900
    );
  };

  const editor = useEditor({
    extensions: [StarterKit],
    content: document.content || "<p>Start writing your ideas here...</p>",

    editorProps: {
      attributes: {
        class: "tiptap-content",
        spellcheck: "true",
      },
    },

    onUpdate: () => {
      scheduleSave();
      setEditorVersion((version) => version + 1);
    },

    onSelectionUpdate: () => {
      setEditorVersion((version) => version + 1);
    },

    onTransaction: () => {
      setEditorVersion((version) => version + 1);
    },
  });

  const updateTitle = (value) => {
    setTitle(value);
    scheduleSave();
  };

  const saveDocument = async () => {
    if (saveInProgressRef.current) {
      saveAgainRef.current = true;
      return false;
    }

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    saveInProgressRef.current = true;
    const versionBeingSaved = saveVersionRef.current;
    const finalTitle = title.trim() || "Untitled Document";
    setSaving(true);
    setSaveStatus("Saving to database...");

    try {
      await onSave?.(finalTitle, editor?.getHTML() || "");
      setTitle(finalTitle);
      if (versionBeingSaved === saveVersionRef.current) {
        setSaveStatus("Saved to database");
      } else {
        saveAgainRef.current = true;
        setSaveStatus("Unsaved changes");
      }
      return true;
    } catch (error) {
      console.error("Unable to save document:", error);
      setSaveStatus("Save failed. Please try again.");
      return false;
    } finally {
      saveInProgressRef.current = false;
      setSaving(false);

      if (saveAgainRef.current) {
        saveAgainRef.current = false;
        if (autosaveTimerRef.current) {
          window.clearTimeout(autosaveTimerRef.current);
        }
        autosaveTimerRef.current = window.setTimeout(
          () => saveDocumentRef.current?.(),
          300
        );
      }
    }
  };

  useEffect(() => {
    saveDocumentRef.current = saveDocument;
  });

  useEffect(() => {
    const handleSaveShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveDocumentRef.current?.();
      }
    };

    window.addEventListener("keydown", handleSaveShortcut);
    return () => {
      window.removeEventListener("keydown", handleSaveShortcut);
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  const handleBack = async () => {
    if (await saveDocument()) onBack?.();
  };

  const exportDocument = () => {
    const safeTitle =
      title.trim().replace(/[&<>"']/g, (character) => {
        const entities = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          "\"": "&quot;",
          "'": "&#39;",
        };
        return entities[character];
      }) || "Untitled Document";
    const fileName =
      Array.from(title.trim(), (character) =>
        /[<>:"/\\|?*]/.test(character) || character.charCodeAt(0) < 32
          ? "-"
          : character
      ).join("") || "Untitled Document";
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  <style>body{max-width:760px;margin:48px auto;padding:0 24px;font:16px/1.7 Arial,sans-serif;color:#253128}h1,h2,h3{line-height:1.3}blockquote{border-left:3px solid #5d9567;padding-left:16px;color:#657367}</style>
</head>
<body>
  <h1>${safeTitle}</h1>
  ${editor?.getHTML() || ""}
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${fileName}.html`;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!editor) {
    return <p>Loading editor...</p>;
  }

  const wordCount = editor
    .getText()
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const characterCount = editor.getText().length;

  const toolButton = (label, active, action, icon, disabled = false) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      className={`editor-tool ${active ? "tool-active" : ""}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </button>
  );

  return (
    <div className="editor-page">
      <header className="editor-topbar">
        <button
          type="button"
          className="back-button"
          onClick={handleBack}
        >
          <ArrowLeft size={18} />
          <span>Workspace</span>
        </button>

        <div className="editor-document-label">
          <FileText size={18} />
          <span>Document editor</span>
        </div>

        <div className="editor-topbar-actions">
          <div
            className={`editor-save-status ${
              saveStatus.startsWith("Save failed") ? "save-error" : ""
            }`}
            role="status"
          >
            {saveStatus === "Saved to database" && <Check size={15} />}
            <span>{saveStatus}</span>
          </div>

          <button
            type="button"
            className="export-document-button"
            onClick={exportDocument}
            title="Download this document as HTML"
          >
            <Download size={16} />
            <span>Export</span>
          </button>

          <button
            type="button"
            className="save-document-button"
            onClick={saveDocument}
            disabled={saving}
            title="Save document (Ctrl+S)"
            aria-keyshortcuts="Control+S Meta+S"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </header>

      <main className="editor-main">
        <div className="editor-title-row">
          <div className="editor-title-controls">
            <input
              className="document-title-input"
              value={title}
              readOnly={!renaming}
              onChange={(event) => updateTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setRenaming(false);
                  saveDocument();
                }

                if (event.key === "Escape") {
                  setRenaming(false);
                  setTitle(document.title || "Untitled Document");
                  setSaveStatus("Unsaved changes");
                }
              }}
              placeholder="Untitled Document"
              aria-label="Document title"
            />

            <button
              type="button"
              className="rename-document-button"
              onClick={() => {
                if (renaming) {
                  setRenaming(false);
                  saveDocument();
                } else {
                  setRenaming(true);
                }
              }}
            >
              <Pencil size={15} />
              <span>{renaming ? "Done" : "Rename"}</span>
            </button>
          </div>

          <span className="document-type-label">
            <FileText size={14} />
            Document
          </span>
        </div>

        <div className="editor-paper">
          <div className="editor-toolbar">
            {toolButton(
              "Bold",
              editor.isActive("bold"),
              () => editor.chain().focus().toggleBold().run(),
              <Bold size={17} />
            )}

            {toolButton(
              "Italic",
              editor.isActive("italic"),
              () => editor.chain().focus().toggleItalic().run(),
              <Italic size={17} />
            )}

            <span className="toolbar-divider" />

            {toolButton(
              "Heading 1",
              editor.isActive("heading", { level: 1 }),
              () =>
                editor.chain().focus().toggleHeading({ level: 1 }).run(),
              <Heading1 size={18} />
            )}

            {toolButton(
              "Heading 2",
              editor.isActive("heading", { level: 2 }),
              () =>
                editor.chain().focus().toggleHeading({ level: 2 }).run(),
              <Heading2 size={18} />
            )}

            <span className="toolbar-divider" />

            {toolButton(
              "Bullet list",
              editor.isActive("bulletList"),
              () => editor.chain().focus().toggleBulletList().run(),
              <List size={18} />
            )}

            {toolButton(
              "Numbered list",
              editor.isActive("orderedList"),
              () => editor.chain().focus().toggleOrderedList().run(),
              <ListOrdered size={18} />
            )}

            {toolButton(
              "Quote",
              editor.isActive("blockquote"),
              () => editor.chain().focus().toggleBlockquote().run(),
              <Quote size={17} />
            )}

            <span className="toolbar-divider" />

            {toolButton(
              "Undo",
              false,
              () => editor.chain().focus().undo().run(),
              <Undo2 size={17} />,
              !editor.can().undo()
            )}

            {toolButton(
              "Redo",
              false,
              () => editor.chain().focus().redo().run(),
              <Redo2 size={17} />,
              !editor.can().redo()
            )}
          </div>

          <EditorContent editor={editor} />
        </div>

        <div className="editor-stats">
          <span>{wordCount} words</span>
          <span>{characterCount} characters</span>
        </div>

        <p className="editor-footer-note">
          Changes autosave to your workspace database. Press Ctrl+S to save
          now, or Export to download an HTML copy.
        </p>
      </main>
    </div>
  );
}

export default DocumentEditor;