import { AnalysisResult, ConflictInfo, ModInfo, ValidationError, ErrorCategory } from '../types';
import { parseScriptFile, parseLocalizationFile, getModRelativePath } from './modParser';

let errorCounter = 0;

function createError(
  modId: string,
  modName: string,
  type: 'error' | 'warning' | 'info',
  category: ErrorCategory,
  message: string,
  file?: string,
  line?: number,
  suggestion?: string
): ValidationError {
  return {
    id: `err_${++errorCounter}`,
    modId,
    modName,
    type,
    category,
    message,
    file,
    line,
    suggestion,
  };
}

/**
 * Проверка дескриптора мода
 */
function validateDescriptor(mod: ModInfo): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!mod.descriptor.name || mod.descriptor.name.trim() === '') {
    errors.push(createError(
      mod.id, mod.name, 'error', 'missing_field',
      'Отсутствует название мода (name)',
      undefined, undefined,
      'Добавьте "name = \\"Название мода\\"" в .mod файл'
    ));
  }

  if (!mod.descriptor.version || mod.descriptor.version.trim() === '') {
    errors.push(createError(
      mod.id, mod.name, 'warning', 'missing_field',
      'Отсутствует версия мода (version)',
      undefined, undefined,
      'Добавьте "version = \\"1.0\\"" в .mod файл'
    ));
  }

  if (!mod.descriptor.supported_version || mod.descriptor.supported_version.trim() === '') {
    errors.push(createError(
      mod.id, mod.name, 'warning', 'missing_field',
      'Отсутствует поддерживаемая версия игры (supported_version)',
      undefined, undefined,
      'Добавьте "supported_version = \\"3.x\\"" в .mod файл'
    ));
  }

  // Проверка версии игры
  if (mod.descriptor.supported_version) {
    const currentVersion = '3.12'; // Текущая версия Stellaris
    const supported = mod.descriptor.supported_version;

    // Проверяем, не слишком ли старая версия
    const supportedNum = parseFloat(supported);
    const currentNum = parseFloat(currentVersion);

    if (!isNaN(supportedNum) && !isNaN(currentNum) && supportedNum < currentNum - 1) {
      errors.push(createError(
        mod.id, mod.name, 'warning', 'version',
        `Мод заявлен для версии ${supported}, а текущая версия игры ${currentVersion}. Мод может быть устаревшим.`,
        undefined, undefined,
        'Проверьте, совместим ли мод с текущей версией игры'
      ));
    }
  }

  // Проверка пути
  if (!mod.descriptor.path || mod.descriptor.path.trim() === '') {
    errors.push(createError(
      mod.id, mod.name, 'error', 'structure',
      'Отсутствует путь к папке мода (path)',
      undefined, undefined,
      'Добавьте "path = \\"mod/ModName\\"" в .mod файл'
    ));
  }

  return errors;
}

/**
 * Проверка скриптовых файлов
 */
function validateScriptFiles(mod: ModInfo): ValidationError[] {
  const errors: ValidationError[] = [];
  const scriptExtensions = ['.txt', '.yml', '.yaml'];
  const scriptFolders = ['common/', 'events/', 'decisions/', 'on_actions/', 'buildings/', 'technologies/', 'ship_sizes/', 'static_modifiers/'];

  for (const file of mod.files) {
    const relativePath = getModRelativePath(file.path);

    // Проверяем скриптовые файлы
    const isScriptFile = scriptFolders.some(folder => relativePath.startsWith(folder)) &&
      scriptExtensions.some(ext => file.name.endsWith(ext));

    if (isScriptFile && !file.name.endsWith('.yml') && !file.name.endsWith('.yaml')) {
      const result = parseScriptFile(file.content);

      for (const err of result.errors) {
        errors.push(createError(
          mod.id, mod.name, 'error', 'syntax',
          err.message,
          relativePath,
          err.line,
          'Проверьте синтаксис файла на наличие незакрытых скобок'
        ));
      }

      for (const warn of result.warnings) {
        errors.push(createError(
          mod.id, mod.name, 'warning', 'syntax',
          warn.message,
          relativePath,
          warn.line
        ));
      }
    }

    // Проверяем файлы локализации
    if (file.name.endsWith('.yml') || file.name.endsWith('.yaml')) {
      const result = parseLocalizationFile(file.content);

      for (const err of result.errors) {
        errors.push(createError(
          mod.id, mod.name, 'error', 'syntax',
          err.message,
          relativePath,
          err.line,
          'Проверьте формат файла локализации'
        ));
      }

      if (result.entries === 0 && file.content.trim().length > 0) {
        errors.push(createError(
          mod.id, mod.name, 'warning', 'structure',
          'Файл локализации не содержит записей',
          relativePath,
          undefined,
          'Проверьте формат файла локализации (l_english: и т.д.)'
        ));
      }
    }

    // Проверка размера файла
    if (file.size > 1024 * 1024) { // > 1MB
      errors.push(createError(
        mod.id, mod.name, 'warning', 'performance',
        `Файл очень большой (${(file.size / 1024 / 1024).toFixed(2)} MB). Это может повлиять на производительность.`,
        relativePath,
        undefined,
        'Разбейте файл на несколько меньших файлов'
      ));
    }

    // Проверка пустых файлов
    if (file.content.trim().length === 0 && file.size > 0) {
      errors.push(createError(
        mod.id, mod.name, 'warning', 'structure',
        'Файл пустой (содержит только пробелы/переводы строк)',
        relativePath,
        undefined,
        'Удалите пустой файл или добавьте содержимое'
      ));
    }

    // Проверка на BOM в файлах
    if (file.content.charCodeAt(0) === 0xFEFF) {
      errors.push(createError(
        mod.id, mod.name, 'warning', 'syntax',
        'Файл содержит BOM (Byte Order Mark). Stellaris может некорректно читать такие файлы.',
        relativePath,
        undefined,
        'Сохраните файл в кодировке UTF-8 без BOM'
      ));
    }

    // Проверка на дублирование ID событий
    if (relativePath.startsWith('events/')) {
      const eventIds = file.content.match(/id\s*=\s*(\w+\.\d+)/g);
      if (eventIds) {
        const seen = new Set<string>();
        for (const match of eventIds) {
          const id = match.replace(/id\s*=\s*/, '');
          if (seen.has(id)) {
            errors.push(createError(
              mod.id, mod.name, 'error', 'syntax',
              `Дублирование ID события: "${id}"`,
              relativePath,
              undefined,
              'Каждое событие должно иметь уникальный ID'
            ));
          }
          seen.add(id);
        }
      }
    }

    // Проверка на использование устаревших ключевых слов
    const deprecatedKeywords = [
      { pattern: /\bevent_window_type\s*=/, replacement: 'Используйте "type" вместо "event_window_type"' },
      { pattern: /\babort_trigger\s*=/, replacement: '"abort_trigger" устарел, используйте условия в самом событии' },
    ];

    for (const dk of deprecatedKeywords) {
      if (dk.pattern.test(file.content)) {
        errors.push(createError(
          mod.id, mod.name, 'info', 'deprecated',
          `Обнаружено устаревшее ключевое слово в файле. ${dk.replacement}`,
          relativePath,
          undefined,
          dk.replacement
        ));
      }
    }
  }

  return errors;
}

/**
 * Проверка структуры мода
 */
function validateStructure(mod: ModInfo): ValidationError[] {
  const errors: ValidationError[] = [];
  const hasLocalisation = mod.files.some(f => {
    const p = getModRelativePath(f.path).toLowerCase();
    return p.startsWith('localisation') || p.startsWith('localization');
  });

  if (!hasLocalisation && mod.files.length > 3) {
    errors.push(createError(
      mod.id, mod.name, 'info', 'structure',
      'Мод не содержит файлов локализации. Тексты будут отображаться как ключи.',
      undefined, undefined,
      'Добавьте папку localisation/english/ с файлами .yml'
    ));
  }

  // Проверка на устаревшие форматы
  for (const file of mod.files) {
    const content = file.content;
    // Проверяем использование устаревших событий
    if (content.includes('mean_time_to_happen') && content.includes('months')) {
      const relativePath = getModRelativePath(file.path);
      errors.push(createError(
        mod.id, mod.name, 'info', 'deprecated',
        'Использование mean_time_to_happen с months может быть устаревшим. Рекомендуется использовать is_triggered_only с on_actions.',
        relativePath,
        undefined,
        'Рассмотрите миграцию на систему on_actions'
      ));
    }
  }

  return errors;
}

/**
 * Поиск конфликтов между модами
 */
function findConflicts(mods: ModInfo[]): ConflictInfo[] {
  const conflicts: ConflictInfo[] = [];
  const fileMap = new Map<string, string[]>(); // relativePath -> modNames

  for (const mod of mods) {
    for (const file of mod.files) {
      const relativePath = getModRelativePath(file.path);

      // Игнорируем файлы локализации (они обычно дополняют друг друга)
      if (relativePath.toLowerCase().startsWith('localisation') ||
          relativePath.toLowerCase().startsWith('localization')) {
        continue;
      }

      if (!fileMap.has(relativePath)) {
        fileMap.set(relativePath, []);
      }
      fileMap.get(relativePath)!.push(mod.name);
    }
  }

  // Находим файлы, которые есть в нескольких модах
  const conflictGroups = new Map<string, { mods: string[]; files: string[] }>();

  for (const [file, modNames] of fileMap.entries()) {
    if (modNames.length > 1) {
      const key = modNames.sort().join('|||');
      if (!conflictGroups.has(key)) {
        conflictGroups.set(key, { mods: [...new Set(modNames)], files: [] });
      }
      conflictGroups.get(key)!.files.push(file);
    }
  }

  for (const [, group] of conflictGroups.entries()) {
    const severity: 'high' | 'medium' | 'low' =
      group.files.length > 5 ? 'high' :
      group.files.length > 2 ? 'medium' : 'low';

    conflicts.push({
      mods: group.mods,
      files: group.files,
      severity,
    });
  }

  return conflicts;
}

/**
 * Проверка зависимостей
 */
function validateDependencies(mods: ModInfo[]): ValidationError[] {
  const errors: ValidationError[] = [];
  const modNames = new Set(mods.map(m => m.name.toLowerCase()));

  for (const mod of mods) {
    for (const dep of mod.dependencies) {
      if (!modNames.has(dep.toLowerCase())) {
        errors.push(createError(
          mod.id, mod.name, 'error', 'dependency',
          `Зависимость "${dep}" не найдена среди загруженных модов`,
          undefined, undefined,
          'Убедитесь, что все необходимые моды загружены'
        ));
      }
    }
  }

  return errors;
}

/**
 * Главная функция анализа
 */
export function analyzeMods(mods: ModInfo[]): AnalysisResult {
  errorCounter = 0;
  const allErrors: ValidationError[] = [];

  // Валидация каждого мода
  for (const mod of mods) {
    allErrors.push(...validateDescriptor(mod));
    allErrors.push(...validateScriptFiles(mod));
    allErrors.push(...validateStructure(mod));
  }

  // Проверка зависимостей между модами
  allErrors.push(...validateDependencies(mods));

  // Поиск конфликтов
  const conflicts = findConflicts(mods);

  // Добавляем конфликты как ошибки
  for (const conflict of conflicts) {
    for (const modName of conflict.mods) {
      const mod = mods.find(m => m.name === modName);
      if (mod) {
        const otherMods = conflict.mods.filter(m => m !== modName);
        allErrors.push(createError(
          mod.id, mod.name,
          conflict.severity === 'high' ? 'error' : 'warning',
          'conflict',
          `Конфликт файлов с модом(ами): ${otherMods.join(', ')} (${conflict.files.length} файлов)`,
          undefined, undefined,
          conflict.severity === 'high'
            ? 'Высокий риск несовместимости. Рассмотрите патч совместимости.'
            : 'Некоторые файлы могут перезаписывать друг друга.'
        ));
      }
    }
  }

  // Статистика
  const totalFiles = mods.reduce((sum, m) => sum + m.files.length, 0);

  return {
    mods,
    errors: allErrors,
    conflicts,
    stats: {
      totalMods: mods.length,
      totalFiles,
      errors: allErrors.filter(e => e.type === 'error').length,
      warnings: allErrors.filter(e => e.type === 'warning').length,
      infos: allErrors.filter(e => e.type === 'info').length,
    },
  };
}
