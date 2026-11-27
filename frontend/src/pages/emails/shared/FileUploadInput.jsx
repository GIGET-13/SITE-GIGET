import React, { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { PaperclipIcon, Upload, X, FileIcon, File } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export const FileUploadInput = ({ onUpload }) => {
  const fileInputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFiles = async (files) => {
    setUploading(true);
    const fileArray = Array.from(files);
    const uploadedFiles = [];

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      const uploadedFile = {
        id: `upload-${Date.now()}-${i}`,
        name: file.name,
        type: file.type,
        size: Math.round(file.size / 1024), // taille en KB
        file: file, // conserver le fichier original
        uploadedAt: new Date(),
      };

      // Simuler un progrès d'upload pour l'interface
      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          const newProgress = prev + 5;
          if (newProgress >= 100) {
            clearInterval(progressInterval);
            return 100;
          }
          return newProgress;
        });
      }, 50);

      uploadedFiles.push(uploadedFile);

      // Lecture du fichier pour prévisualisation si nécessaire
      try {
        const reader = new FileReader();
        reader.onload = () => {
          uploadedFile.dataUrl = reader.result;
        };
        reader.readAsDataURL(file);
      } catch (error) {
        console.error("Erreur lors de la lecture du fichier:", error);
      }

      // Simuler une fin d'upload
      setTimeout(() => {
        clearInterval(progressInterval);
        setProgress(100);
        setTimeout(() => {
          setUploading(false);
          setProgress(0);
          onUpload(uploadedFiles);
        }, 300);
      }, 800);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();

    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
    }
  };

  const handleClick = () => {
    fileInputRef.current.click();
  };

  return (
    <div className="w-full">
      <div
        className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
          dragActive
            ? "border-blue-500 bg-blue-50"
            : "border-gray-300 hover:border-blue-400 bg-white"
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleChange}
          className="hidden"
        />

        {uploading ? (
          <div className="space-y-2">
            <Upload className="h-6 w-6 text-blue-500 mx-auto" />
            <p className="text-sm text-gray-500">Téléchargement en cours...</p>
            <Progress value={progress} className="h-2 w-3/4 mx-auto" />
          </div>
        ) : (
          <div className="space-y-2 cursor-pointer">
            <PaperclipIcon className="h-6 w-6 text-blue-500 mx-auto" />
            <p className="text-sm font-medium">
              Glissez-déposez des fichiers ou cliquez pour parcourir
            </p>
            <p className="text-xs text-gray-500">
              PNG, JPG, PDF, DOCX, XLSX (max 30 MB)
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export const FilePreview = ({ file, onDelete }) => {
  const getFileIcon = () => {
    const extension = file.name.split(".").pop().toLowerCase();

    if (file.type.startsWith("image/")) {
      return (
        <img
          src={file.dataUrl}
          alt={file.name}
          className="w-8 h-8 object-cover rounded"
        />
      );
    }

    switch (extension) {
      case "pdf":
        return <FileIcon className="h-8 w-8 text-red-500" />;
      case "doc":
      case "docx":
        return <FileIcon className="h-8 w-8 text-blue-600" />;
      case "xls":
      case "xlsx":
        return <FileIcon className="h-8 w-8 text-green-600" />;
      default:
        return <File className="h-8 w-8 text-gray-400" />;
    }
  };

  const formatFileSize = (sizeKb) => {
    if (sizeKb < 1024) return `${sizeKb} KB`;
    return `${(sizeKb / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="flex items-center justify-between p-3 bg-white border rounded-lg shadow-sm">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {getFileIcon()}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{file.name}</p>
          <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
        </div>
      </div>
      <button
        onClick={() => onDelete(file.id)}
        className="p-1.5 hover:bg-red-50 rounded-full text-red-500 hover:text-red-700"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
