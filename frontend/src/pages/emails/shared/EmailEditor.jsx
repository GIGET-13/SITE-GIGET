import React, { useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Underline,
  Palette,
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";

export const EmailEditor = ({ initialContent = "", onChange }) => {
  const editorRef = useRef(null);
  const [content, setContent] = useState(initialContent);

  // Fonction pour exécuter les commandes de formatage
  const execCommand = (command, value = null) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      const newContent = editorRef.current.innerHTML;
      setContent(newContent);
      if (onChange) {
        onChange(newContent);
      }
    }
  };

  // Fonction pour changer la couleur du texte
  const changeTextColor = (color) => {
    execCommand("foreColor", color);
  };

  // Fonction pour changer la taille de police
  const changeFontSize = (size) => {
    execCommand("fontSize", size);
  };

  // Gestionnaire de changement de contenu amélioré
  const handleContentChange = () => {
    if (editorRef.current) {
      const newContent = editorRef.current.innerHTML;
      setContent(newContent);
      if (onChange) {
        onChange(newContent);
      }
    }
  };

  // Mettre à jour le contenu quand initialContent change
  useEffect(() => {
    if (editorRef.current && initialContent !== content) {
      editorRef.current.innerHTML = initialContent;
      setContent(initialContent);
    }
  }, [initialContent]);

  return (
    <div className="border rounded-md">
      {/* Barre d'outils */}
      <div className="border-b bg-slate-50 p-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => execCommand("bold")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Gras"
        >
          <Bold size={16} />
        </button>

        <button
          type="button"
          onClick={() => execCommand("italic")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Italique"
        >
          <Italic size={16} />
        </button>

        <button
          type="button"
          onClick={() => execCommand("underline")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Souligné"
        >
          <Underline size={16} />
        </button>

        <div className="border-l mx-2"></div>

        {/* Couleurs prédéfinies */}
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => changeTextColor("#000000")}
            className="w-6 h-6 rounded"
            style={{ backgroundColor: "#000000" }}
            title="Noir"
          />
          <button
            type="button"
            onClick={() => changeTextColor("#943634")}
            className="w-6 h-6 rounded"
            style={{ backgroundColor: "#943634" }}
            title="Rouge"
          />
          <button
            type="button"
            onClick={() => changeTextColor("#1F86FF")}
            className="w-6 h-6 rounded"
            style={{ backgroundColor: "#1F86FF" }}
            title="Bleu"
          />
          <button
            type="button"
            onClick={() => changeTextColor("#6b7280")}
            className="w-6 h-6 rounded"
            style={{ backgroundColor: "#6b7280" }}
            title="Gris"
          />
        </div>

        <div className="border-l mx-2"></div>

        {/* Taille de police */}
        <select
          onChange={(e) => changeFontSize(e.target.value)}
          className="px-2 py-1 border rounded text-sm"
          defaultValue="3"
        >
          <option value="1">Très petit</option>
          <option value="2">Petit</option>
          <option value="3">Normal</option>
          <option value="4">Grand</option>
          <option value="5">Très grand</option>
        </select>

        <div className="border-l mx-2"></div>

        {/* Alignement */}
        <button
          type="button"
          onClick={() => execCommand("justifyLeft")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Aligner à gauche"
        >
          <AlignLeft size={16} />
        </button>

        <button
          type="button"
          onClick={() => execCommand("justifyCenter")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Centrer"
        >
          <AlignCenter size={16} />
        </button>

        <button
          type="button"
          onClick={() => execCommand("justifyRight")}
          className="p-2 hover:bg-slate-200 rounded"
          title="Aligner à droite"
        >
          <AlignRight size={16} />
        </button>
      </div>

      {/* Zone d'édition */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleContentChange}
        onBlur={handleContentChange}
        className="min-h-[200px] p-4 outline-none"
        style={{ lineHeight: "1.6" }}
        suppressContentEditableWarning={true}
      />
    </div>
  );
};
