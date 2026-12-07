import React from "react";

export const HighlightText = ({ text, highlight }) => {
  if (!text) return null;
  if (!highlight || !highlight.trim()) {
    return <span>{text}</span>;
  }
  try {
    const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    const parts = text.split(regex);
    const occurrences = new Map();
    return (
      <span>
        {parts.map((part) => {
          const occurrence = occurrences.get(part) ?? 0;
          occurrences.set(part, occurrence + 1);
          return regex.test(part) ? (
            <mark key={`${part}-${occurrence}`} className="bg-yellow-300 text-black p-0 rounded-sm">
              {part}
            </mark>
          ) : (
            part
          );
        })}
      </span>
    );
  } catch (error) {
    // En cas d'erreur avec la regex (par exemple, si highlight est mal formé)
    console.error("Regex error in HighlightText:", error);
    return <span>{text}</span>;
  }
};
