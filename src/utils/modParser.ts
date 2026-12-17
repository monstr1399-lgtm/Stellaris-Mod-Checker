import { ModDescriptor, ModFile, ModInfo } from '../types';

/**
 * Парсер .mod файлов Stellaris
 * Формат: ключевое слово = "значение" или ключевое слово = { ... }
 */
export function parseModDescriptor(content: string): ModDescriptor {
  const descriptor: ModDescriptor = {
    name: '',
    version: '',
    supported_version: '',
    tags: [],
    dependencies: [],
    path: '',
    remote_file_id: '',
    picture: '',
  };

  const lines = content.split('\n');
  let currentKey = '';
  let inArray = false;
  let arrayValues: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Пропускаем комментарии
    if (line.startsWith('#') || line === '') continue;

    // Обработка массивов (tags, dependencies)
    if (inArray) {
      if (line === '}') {
        if (currentKey === 'tags') {
          descriptor.tags = arrayValues;
        } else if (currentKey === 'dependencies') {
          descriptor.dependencies = arrayValues;
        }
        inArray = false;
        arrayValues = [];
        continue;
      }
      // Значения в массиве могут быть в кавычках
      const match = line.match(/^"([^"]+)"$/);
      if (match) {
        arrayValues.push(match[1]);
      } else if (!line.startsWith('{')) {
        arrayValues.push(line.replace(/"/g, ''));
      }
      continue;
    }

    // Парсинг ключ = значение
    const kvMatch = line.match(/^(\w+)\s*=\s*(.+)$/);
    if (kvMatch) {
      const key = kvMatch[1];
      let value = kvMatch[2].trim();

      // Проверяем, начинается ли значение с { (массив)
      if (value === '{') {
        currentKey = key;
        inArray = true;
        arrayValues = [];
        continue;
      }

      // Убираем кавычки
      value = value.replace(/^"(.*)"$/, '$1');

      switch (key) {
        case 'name':
          descriptor.name = value;
          break;
        case 'version':
          descriptor.version = value;
          break;
        case 'supported_version':
          descriptor.supported_version = value;
          break;
        case 'path':
          descriptor.path = value;
          break;
        case 'remote_file_id':
          descriptor.remote_file_id = value;
          break;
        case 'picture':
          descriptor.picture = value;
          break;
        case 'tags':
          if (value === '{') {
            currentKey = key;
            inArray = true;
            arrayValues = [];
          }
          break;
        case 'dependencies':
          if (value === '{') {
            currentKey = key;
            inArray = true;
            arrayValues = [];
          }
          break;
        default:
          descriptor[key] = value;
      }
    }
  }

  return descriptor;
}

/**
 * Парсер скриптовых файлов Stellaris (event, trigger, effect и т.д.)
 */
export function parseScriptFile(content: string): {
  valid: boolean;
  errors: { line: number; message: string }[];
  warnings: { line: number; message: string }[];
} {
  const errors: { line: number; message: string }[] = [];
  const warnings: { line: number; message: string }[] = [];
  const lines = content.split('\n');

  let braceCount = 0;
  let bracketCount = 0;
  let parenCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Пропускаем комментарии
    if (trimmed.startsWith('#')) continue;

    // Считаем скобки
    for (const char of trimmed) {
      if (char === '{') braceCount++;
      if (char === '}') braceCount--;
      if (char === '[') bracketCount++;
      if (char === ']') bracketCount--;
      if (char === '(') parenCount++;
      if (char === ')') parenCount--;
    }

    // Проверяем незакрытые скобки в конце каждой строки (грубая проверка)
    if (braceCount < 0) {
      errors.push({ line: i + 1, message: 'Неожиданная закрывающая скобка "}"' });
      braceCount = 0;
    }
    if (bracketCount < 0) {
      errors.push({ line: i + 1, message: 'Неожиданная закрывающая скобка "]"' });
      bracketCount = 0;
    }
    if (parenCount < 0) {
      errors.push({ line: i + 1, message: 'Неожиданная закрывающая скобка ")"' });
      parenCount = 0;
    }

    // Проверка на типичные ошибки
    // Дублирующиеся операторы сравнения
    if (trimmed.match(/=\s*=\s*[^=]/)) {
      warnings.push({ line: i + 1, message: 'Возможно дублирование оператора сравнения "=="' });
    }

    // Пустые блоки
    if (trimmed.match(/\{\s*\}/)) {
      warnings.push({ line: i + 1, message: 'Пустой блок "{}"' });
    }
  }

  // Проверяем незакрытые скобки в конце файла
  if (braceCount > 0) {
    errors.push({ line: lines.length, message: `Незакрытые фигурные скобки: ${braceCount} шт.` });
  }
  if (bracketCount > 0) {
    errors.push({ line: lines.length, message: `Незакрытые квадратные скобки: ${bracketCount} шт.` });
  }
  if (parenCount > 0) {
    errors.push({ line: lines.length, message: `Незакрытые круглые скобки: ${parenCount} шт.` });
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Парсер файлов локализации Stellaris
 */
export function parseLocalizationFile(content: string): {
  valid: boolean;
  errors: { line: number; message: string }[];
  entries: number;
} {
  const errors: { line: number; message: string }[] = [];
  const lines = content.split('\n');
  let entries = 0;
  let encodingChecked = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Пропускаем комментарии и пустые строки
    if (trimmed.startsWith('#') || trimmed === '') continue;

    // Первая строка должна содержать кодировку
    if (!encodingChecked) {
      encodingChecked = true;
      if (trimmed.match(/^l_[a-z]+\s*:/)) {
        // Это строка кодировки, всё ок
        continue;
      } else if (!trimmed.includes(':') && !trimmed.includes('"')) {
        // Возможно отсутствует строка кодировки
        warnings_check: {
          // Не ошибка, но предупреждение
        }
      }
    }

    // Проверяем формат ключ: "значение"
    const locMatch = trimmed.match(/^(\w+)\s*:\d*\s*"(.*)"/);
    if (locMatch) {
      entries++;
      // Проверяем незакрытые скобки в значении
      const value = locMatch[2];
      const openBrackets = (value.match(/\[/g) || []).length;
      const closeBrackets = (value.match(/\]/g) || []).length;
      if (openBrackets !== closeBrackets) {
        errors.push({ line: i + 1, message: `Несовпадение скобок в локализованном тексте ключа "${locMatch[1]}"` });
      }

      // Проверяем формат цветовых тегов
      const colorTags = value.match(/\$[^$]+\$/g);
      if (colorTags) {
        for (const tag of colorTags) {
          if (tag.length < 3) {
            errors.push({ line: i + 1, message: `Некорректный цветовой тег "${tag}" в ключе "${locMatch[1]}"` });
          }
        }
      }
    } else if (trimmed.includes(':') && !trimmed.startsWith('l_')) {
      // Строка с : но не соответствует формату
      const parts = trimmed.split(':');
      if (parts.length >= 2) {
        const afterColon = parts.slice(1).join(':').trim();
        if (!afterColon.startsWith('"') && !afterColon.startsWith('#')) {
          errors.push({ line: i + 1, message: 'Значение локализации должно быть в кавычках' });
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, entries };
}

/**
 * Извлечение пути файла из структуры мода
 */
export function getModRelativePath(filePath: string): string {
  // Убираем префиксы пути
  const parts = filePath.replace(/\\/g, '/').split('/');
  // Ищем стандартные папки модов
  const modFolders = ['common', 'events', 'localisation', 'gfx', 'interface', 'sound', 'flags', 'fonts'];
  for (let i = 0; i < parts.length; i++) {
    if (modFolders.includes(parts[i].toLowerCase())) {
      return parts.slice(i).join('/');
    }
  }
  return filePath;
}

/**
 * Создание объекта мода из файлов
 */
export function createModFromFiles(files: ModFile[], modDescriptorContent?: string): ModInfo {
  let descriptor: ModDescriptor;

  if (modDescriptorContent) {
    descriptor = parseModDescriptor(modDescriptorContent);
  } else {
    // Пытаемся найти .mod файл среди загруженных
    const modFile = files.find(f => f.name.endsWith('.mod'));
    if (modFile) {
      descriptor = parseModDescriptor(modFile.content);
    } else {
      descriptor = {
        name: 'Unknown Mod',
        version: '',
        supported_version: '',
        tags: [],
        dependencies: [],
        path: '',
        remote_file_id: '',
        picture: '',
      };
    }
  }

  return {
    id: generateId(),
    name: descriptor.name || 'Unknown Mod',
    version: descriptor.version,
    supportedVersion: descriptor.supported_version,
    tags: descriptor.tags,
    dependencies: descriptor.dependencies,
    path: descriptor.path,
    files: files,
    descriptor: descriptor,
  };
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}
