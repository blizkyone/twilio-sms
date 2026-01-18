import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { previewFile } from "../api/client";
import type { PreviewResponse } from "../types";

interface FileUploadProps {
  onFileProcessed: (result: PreviewResponse, fileName: string) => void;
  isLoading: boolean;
}

export function FileUpload({ onFileProcessed, isLoading }: FileUploadProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setUploadError(null);
      setProcessing(true);

      try {
        // Send file directly to preview endpoint - no separate upload
        const result = await previewFile(file);
        onFileProcessed(result, file.name);
      } catch (error) {
        setUploadError(
          error instanceof Error ? error.message : "Failed to process file",
        );
      } finally {
        setProcessing(false);
      }
    },
    [onFileProcessed],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
        ".xlsx",
      ],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
    disabled: isLoading || processing,
  });

  return (
    <div className="mb-6">
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-xl p-8 text-center cursor-pointer
          transition-all duration-200
          ${
            isDragActive
              ? "border-blue-500 bg-blue-50"
              : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
          }
          ${isLoading || processing ? "opacity-50 cursor-not-allowed" : ""}
        `}
      >
        <input {...getInputProps()} />

        <div className="text-5xl mb-4">📁</div>

        {processing ? (
          <p className="text-gray-600">Processing file...</p>
        ) : isDragActive ? (
          <p className="text-blue-600 font-medium">Drop the file here...</p>
        ) : (
          <>
            <p className="text-gray-700 font-medium mb-2">
              Drag & drop a file here, or click to select
            </p>
            <p className="text-gray-500 text-sm">
              Supports CSV, XLSX, and XLS files
            </p>
          </>
        )}
      </div>

      {uploadError && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {uploadError}
        </div>
      )}
    </div>
  );
}
