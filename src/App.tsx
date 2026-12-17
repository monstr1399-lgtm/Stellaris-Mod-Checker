import { useState, useCallback } from 'react';
import FileUploader from './components/FileUploader';
import ModReport from './components/ModReport';
import ModdingTips from './components/ModdingTips';
import { analyzeMods } from './utils/modValidator';
import { createModFromFiles, parseModDescriptor, getModRelativePath } from './utils/modParser';
import { AnalysisResult, ModInfo, ModFile } from './types';
import { Rocket, RotateCcw, Download, Github, FlaskConical } from 'lucide-react';

export default function App() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadedMods, setLoadedMods] = useState<ModInfo[]>([]);

  const handleFilesLoaded = useCallback(async (files: ModFile[]) => {
    setIsAnalyzing(true);

    // Группируем файлы по модам
    const modGroups = groupFilesByMod(files);
    const mods: ModInfo[] = [];

    for (const [, groupFiles] of modGroups.entries()) {
      const modDescriptorFile = groupFiles.find(f => f.name.endsWith('.mod'));
      const mod = createModFromFiles(groupFiles, modDescriptorFile?.content);
      mods.push(mod);
    }

    // Если не удалось разделить на моды, создаём один общий
    if (mods.length === 0) {
      const mod = createModFromFiles(files);
      mods.push(mod);
    }

    // Небольшая задержка для анимации
    await new Promise(resolve => setTimeout(resolve, 500));

    setLoadedMods(mods);
    const analysisResult = analyzeMods(mods);
    setResult(analysisResult);
    setIsAnalyzing(false);
  }, []);

  const handleDemo = () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      const demoMods = createDemoMods();
      setLoadedMods(demoMods);
      const analysisResult = analyzeMods(demoMods);
      setResult(analysisResult);
      setIsAnalyzing(false);
    }, 1000);
  };

  const handleReset = () => {
    setResult(null);
    setLoadedMods([]);
  };

  const handleExportReport = () => {
    if (!result) return;

    let report = '# Отчёт проверки модов Stellaris\n\n';
    report += `Дата: ${new Date().toLocaleString('ru-RU')}\n\n`;
    report += `## Статистика\n`;
    report += `- Модов: ${result.stats.totalMods}\n`;
    report += `- Файлов: ${result.stats.totalFiles}\n`;
    report += `- Ошибок: ${result.stats.errors}\n`;
    report += `- Предупреждений: ${result.stats.warnings}\n`;
    report += `- Информационных: ${result.stats.infos}\n\n`;

    if (result.conflicts.length > 0) {
      report += `## Конфликты\n`;
      for (const conflict of result.conflicts) {
        report += `\n### ${conflict.mods.join(' ↔ ')}\n`;
        report += `- Серьёзность: ${conflict.severity}\n`;
        report += `- Файлы: ${conflict.files.join(', ')}\n`;
      }
    }

    report += `\n## Ошибки и предупреждения\n`;
    for (const mod of result.mods) {
      const modErrors = result.errors.filter(e => e.modId === mod.id);
      if (modErrors.length > 0) {
        report += `\n### ${mod.name}\n`;
        for (const err of modErrors) {
          const prefix = err.type === 'error' ? '❌' : err.type === 'warning' ? '⚠️' : 'ℹ️';
          report += `${prefix} [${err.category}] ${err.message}`;
          if (err.file) report += ` (${err.file}${err.line ? `:${err.line}` : ''})`;
          report += '\n';
          if (err.suggestion) report += `   💡 ${err.suggestion}\n`;
        }
      }
    }

    const blob = new Blob([report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stellaris-mod-report.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 via-gray-900 to-black text-white">
      {/* Звёздный фон */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="stars-bg" />
      </div>

      {/* Хедер */}
      <header className="relative z-10 border-b border-gray-800/50 bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600/20 rounded-lg">
              <Rocket className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                Stellaris Mod Checker
              </h1>
              <p className="text-xs text-gray-500">Проверка модов на ошибки и совместимость</p>
            </div>
          </div>

          {result && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportReport}
                className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Экспорт</span>
              </button>
              <button
                onClick={handleReset}
                className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="hidden sm:inline">Новая проверка</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Основной контент */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 py-8">
        {!result ? (
          <div className="space-y-8">
            {/* Герой секция */}
            <div className="text-center py-8">
              <h2 className="text-4xl md:text-5xl font-bold mb-4">
                <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 bg-clip-text text-transparent">
                  Проверка модов Stellaris
                </span>
              </h2>
              <p className="text-gray-400 text-lg max-w-2xl mx-auto">
                Загрузите моды для проверки синтаксиса, конфликтов, зависимостей и типичных ошибок
              </p>
            </div>

            {/* Загрузчик */}
            <FileUploader onFilesLoaded={handleFilesLoaded} />

            {/* Демо кнопка */}
            <div className="text-center">
              <button
                onClick={handleDemo}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 rounded-xl text-white font-medium transition-all hover:scale-105 shadow-lg shadow-purple-600/20"
              >
                <FlaskConical className="w-5 h-5" />
                Запустить демо с примерами модов
              </button>
              <p className="text-xs text-gray-500 mt-2">Попробуйте без загрузки файлов — на тестовых данных</p>
            </div>

            {/* Возможности */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
              <FeatureCard
                icon="🔍"
                title="Проверка синтаксиса"
                description="Анализ скобок, формата файлов, ошибок в скриптах и локализации"
              />
              <FeatureCard
                icon="⚔️"
                title="Поиск конфликтов"
                description="Обнаружение модов, которые перезаписывают одни и те же файлы"
              />
              <FeatureCard
                icon="🔗"
                title="Проверка зависимостей"
                description="Проверка наличия всех необходимых зависимостей между модами"
              />
            </div>

            {/* Подсказки по моддингу */}
            <div className="mt-8">
              <ModdingTips />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Заголовок результатов */}
            <div className="flex items-center gap-3 mb-6">
              <div className={`w-3 h-3 rounded-full ${
                result.stats.errors > 0 ? 'bg-red-500 animate-pulse' :
                result.stats.warnings > 0 ? 'bg-yellow-500' : 'bg-green-500'
              }`} />
              <h2 className="text-2xl font-bold">
                {result.stats.errors > 0
                  ? `Обнаружено ${result.stats.errors} ошибок`
                  : result.stats.warnings > 0
                  ? `Найдено ${result.stats.warnings} предупреждений`
                  : 'Ошибок не обнаружено!'}
              </h2>
            </div>

            {/* Отчёт */}
            <ModReport result={result} />
          </div>
        )}

        {/* Индикатор загрузки */}
        {isAnalyzing && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-gray-800 rounded-2xl p-8 flex flex-col items-center gap-4 border border-gray-700">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-purple-600/30 rounded-full" />
                <div className="absolute inset-0 w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="text-gray-300 font-medium">Анализируем моды...</p>
              <p className="text-gray-500 text-sm">Проверяем синтаксис, зависимости и конфликты</p>
            </div>
          </div>
        )}
      </main>

      {/* Футер */}
      <footer className="relative z-10 border-t border-gray-800/50 mt-16">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center text-gray-500 text-sm">
          <p>Stellaris Mod Checker • Проверка модов для Stellaris</p>
          <p className="mt-1 text-xs text-gray-600">
            Поддерживаются форматы: .mod, .txt, .yml • Все проверки выполняются локально в браузере
          </p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl p-5 hover:bg-gray-800/50 transition-colors">
      <div className="text-3xl mb-3">{icon}</div>
      <h3 className="font-semibold text-gray-200 mb-1">{title}</h3>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}

/**
 * Создание демо-модов для тестирования
 */
function createDemoMods(): ModInfo[] {
  const mod1Files: ModFile[] = [
    {
      name: 'better_economy.mod',
      path: 'better_economy.mod',
      content: `name = "Better Economy Mod"
version = "2.1"
supported_version = "3.8.*"
tags = {
  "Economy"
  "Balance"
}
path = "mod/better_economy"`,
      size: 200,
    },
    {
      name: 'economy_events.txt',
      path: 'mod/better_economy/events/economy_events.txt',
      content: `namespace = economy_events

event = {
  id = economy_events.1
  title = "economic_boom"
  desc = "economic_boom_desc"
  trigger = {
    is_country_type = default
    num_owned_planets > 5
  }
  mean_time_to_happen = {
    months = 120
  }
  immediate = {
    add_resource = {
      minerals = 5000
      energy = 3000
    }
  }
  option = {
    name = "great"
  }
}`,
      size: 450,
    },
    {
      name: 'economy_modifiers.txt',
      path: 'mod/better_economy/common/static_modifiers/economy_modifiers.txt',
      content: `trade_value_bonus = {
  trade_value_add = 15
  icon = "gfx/interface/icons/resource_trade_value.dds"
}

mining_guild_bonus = {
  mineral_harvest_add = 10
  research_speed = 0.05
}`,
      size: 250,
    },
    {
      name: 'l_english.yml',
      path: 'mod/better_economy/localisation/english/l_english.yml',
      content: `l_english:
 economic_boom:0 "Economic Boom"
 economic_boom_desc:0 "Our empire is experiencing unprecedented economic growth!"
 trade_value_bonus:0 "Trade Value Bonus"
 mining_guild_bonus:0 "Mining Guild Bonus"`,
      size: 300,
    },
  ];

  const mod2Files: ModFile[] = [
    {
      name: 'military_overhaul.mod',
      path: 'military_overhaul.mod',
      content: `name = "Military Overhaul"
version = "1.5"
supported_version = "3.4.*"
tags = {
  "Military"
  "Overhaul"
}
dependencies = {
  "Better Economy Mod"
  "UI Framework"
}
path = "mod/military_overhaul"`,
      size: 280,
    },
    {
      name: 'ship_sizes.txt',
      path: 'mod/military_overhaul/common/ship_sizes/military_ships.txt',
      content: `titan_mk2 = {
  is_space_station = no
  icon = "GFX_ship_icon_titan"
  size = large
  module_slots = 5
  ship_class_icon_frame = 35
  max_speed = 80
  acceleration = 0.2
  rotation_speed = 0.15
  corrosion = 1.0
  hp = 80000
  armor = 30000
  shield = 20000
  {
  }
}`,
      size: 380,
    },
    {
      name: 'economy_modifiers.txt',
      path: 'mod/military_overhaul/common/static_modifiers/economy_modifiers.txt',
      content: `war_economy_bonus = {
  resource_production_mult = 0.25
  ship_fire_rate = 0.1
}`,
      size: 100,
    },
    {
      name: 'military_events.txt',
      path: 'mod/military_overhaul/events/military_events.txt',
      content: `namespace = military_events

event = {
  id = military_events.1
  title = "fleet_review"
  desc = "fleet_review_desc"
  trigger = {
    is_country_type = default
    has_fleet_size > 100
  }
  mean_time_to_happen = {
    months == 60
  }
  option = {
    name = "excellent"
    custom_tooltip = {
    }
  }
}
`,
      size: 350,
    },
  ];

  const mod3Files: ModFile[] = [
    {
      name: 'ui_enhancements.mod',
      path: 'ui_enhancements.mod',
      content: `name = "UI Enhancements"
version = "3.0"
supported_version = "3.12.*"
tags = {
  "UI"
  "Quality of Life"
}
path = "mod/ui_enhancements"`,
      size: 180,
    },
    {
      name: 'interface.txt',
      path: 'mod/ui_enhancements/interface/interface.txt',
      content: `# UI Enhancement interface modifications
spriteTypes = {
  SpriteType = {
    name = "GFX_enhanced_topbar"
    texturefile = "gfx/interface/enhanced/topbar.dds"
    noOfFrames = 1
  }
}
`,
      size: 250,
    },
  ];

  return [
    createModFromFiles(mod1Files),
    createModFromFiles(mod2Files),
    createModFromFiles(mod3Files),
  ];
}

/**
 * Группировка файлов по модам
 */
function groupFilesByMod(files: ModFile[]): Map<string, ModFile[]> {
  const groups = new Map<string, ModFile[]>();

  for (const file of files) {
    // Определяем мод по пути
    const path = file.path.replace(/\\/g, '/');
    const parts = path.split('/');

    // Ищем .mod файл для определения группы
    let modKey = 'default';

    if (file.name.endsWith('.mod')) {
      modKey = file.name.replace('.mod', '');
    } else {
      // Пытаемся определить мод по структуре пути
      // Ищем корневую папку мода
      const modFolders = ['common', 'events', 'localisation', 'localization', 'gfx', 'interface', 'sound', 'flags', 'fonts', 'decisions', 'buildings'];
      for (let i = 0; i < parts.length; i++) {
        if (modFolders.includes(parts[i].toLowerCase())) {
          // Мод - это папка перед стандартной папкой
          if (i > 0) {
            modKey = parts[i - 1];
          }
          break;
        }
      }

      // Если не нашли стандартную папку, используем первую часть пути
      if (modKey === 'default' && parts.length > 1) {
        modKey = parts[0];
      }
    }

    if (!groups.has(modKey)) {
      groups.set(modKey, []);
    }
    groups.get(modKey)!.push(file);
  }

  return groups;
}
