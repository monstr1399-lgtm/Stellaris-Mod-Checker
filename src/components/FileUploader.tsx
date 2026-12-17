import React, { useCallback, useState } from 'react';
import { Upload, FileText, AlertTriangle } from 'lucide-react';

interface FileUploaderProps {
  onFilesLoaded: (files: { name: string; path: string; content: string; size: number }[]) => void;
}

export default function FileUploader({ onFilesLoaded }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileCount, setFileCount] = useState(0);

  const processFiles = useCallback(async (fileList: FileList | File[]) => {
    const files: { name: string; path: string; content: string; size: number }[] = [];
    const fileArray = Array.from(fileList);

    for (const file of fileArray) {
      try {
        const content = await file.text();
        files.push({
          name: file.name,
          path: file.webkitRelativePath || file.name,
          content,
          size: file.size,
        });
      } catch (e) {
        console.error(`Ошибка чтения файла ${file.name}:`, e);
      }
    }

    setFileCount(files.length);
    if (files.length > 0) {
      onFilesLoaded(files);
    }
  }, [onFilesLoaded]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    if (items) {
      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i].webkitGetAsEntry();
        if (item) {
          traverseFileTree(item, files);
        }
      }
      // После сбора всех файлов
      setTimeout(() => {
        if (files.length > 0) {
          processFiles(files);
        }
      }, 500);
    } else {
      processFiles(e.dataTransfer.files);
    }
  }, [processFiles]);

  const traverseFileTree = (item: any, files: File[]) => {
    if (item.isFile) {
      item.file((file: File) => {
        // Добавляем путь относительно корня
        Object.defineProperty(file, 'webkitRelativePath', {
          value: item.fullPath.substring(1),
          writable: false,
        });
        files.push(file);
      });
    } else if (item.isDirectory) {
      const reader = item.createReader();
      const readEntries = () => {
        reader.readEntries((entries: any[]) => {
          if (entries.length > 0) {
            for (const entry of entries) {
              traverseFileTree(entry, files);
            }
            readEntries();
          }
        });
      };
      readEntries();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(e.target.files);
    }
  };

  return (
    <div className="w-full">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 cursor-pointer
          ${isDragging
            ? 'border-purple-400 bg-purple-500/10 scale-[1.02]'
            : 'border-gray-600 hover:border-purple-500/50 hover:bg-gray-800/50'
          }
        `}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          multiple
          className="hidden"
          onChange={handleFileInput}
          accept=".mod,.txt,.yml,.yaml,.json"
        />

        <div className="flex flex-col items-center gap-4">
          <div className={`p-4 rounded-full ${isDragging ? 'bg-purple-500/20' : 'bg-gray-700/50'}`}>
            {isDragging ? (
              <FileText className="w-12 h-12 text-purple-400 animate-bounce" />
            ) : (
              <Upload className="w-12 h-12 text-gray-400" />
            )}
          </div>

          <div>
            <p className="text-xl font-semibold text-gray-200">
              {isDragging ? 'Отпустите файлы для загрузки' : 'Перетащите папку с модами сюда'}
            </p>
            <p className="text-gray-400 mt-2">
              или нажмите для выбора файлов
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mt-4">
            <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300">.mod</span>
            <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300">.txt</span>
            <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300">.yml</span>
            <span className="px-3 py-1 bg-gray-700/50 rounded-full text-xs text-gray-300">Папки модов</span>
          </div>
        </div>
      </div>

      {fileCount > 0 && (
        <div className="mt-4 flex items-center gap-2 text-green-400">
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">Загружено файлов: {fileCount}</span>
        </div>
      )}

      <div className="mt-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">💡 Как использовать:</h3>
        <ul className="text-xs text-gray-400 space-y-1">
          <li>• Перетащите папку с модами из директории Steam/SteamApps/workshop</li>
          <li>• Или выберите отдельные файлы модов (.mod, .txt, .yml)</li>
          <li>• Программа проверит синтаксис, зависимости и конфликты</li>
          <li>• Поддерживаются моды для Stellaris 3.x</li>
        </ul>
      </div>
    </div>
  );
}
