import { AnalysisResult, ValidationError, ErrorCategory } from '../types';
import { AlertCircle, AlertTriangle, Info, XCircle, ChevronDown, ChevronRight, FileText } from 'lucide-react';
import { useState } from 'react';

interface ModReportProps {
  result: AnalysisResult;
}

const categoryLabels: Record<ErrorCategory, string> = {
  syntax: 'Синтаксис',
  missing_field: 'Отсутствующие поля',
  version: 'Версия',
  conflict: 'Конфликты',
  dependency: 'Зависимости',
  structure: 'Структура',
  performance: 'Производительность',
  deprecated: 'Устаревшее',
};

const categoryIcons: Record<ErrorCategory, string> = {
  syntax: '📝',
  missing_field: '📋',
  version: '🔢',
  conflict: '⚔️',
  dependency: '🔗',
  structure: '📁',
  performance: '⚡',
  deprecated: '⏰',
};

export default function ModReport({ result }: ModReportProps) {
  const [expandedMods, setExpandedMods] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ErrorCategory | 'all'>('all');

  const toggleMod = (modId: string) => {
    setExpandedMods(prev => {
      const next = new Set(prev);
      if (next.has(modId)) {
        next.delete(modId);
      } else {
        next.add(modId);
      }
      return next;
    });
  };

  const filteredErrors = result.errors.filter(err => {
    if (filter !== 'all' && err.type !== filter) return false;
    if (categoryFilter !== 'all' && err.category !== categoryFilter) return false;
    return true;
  });

  const errorsByMod = new Map<string, ValidationError[]>();
  for (const err of filteredErrors) {
    if (!errorsByMod.has(err.modId)) {
      errorsByMod.set(err.modId, []);
    }
    errorsByMod.get(err.modId)!.push(err);
  }

  return (
    <div className="space-y-6">
      {/* Статистика */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Модов" value={result.stats.totalMods} color="blue" />
        <StatCard label="Файлов" value={result.stats.totalFiles} color="gray" />
        <StatCard label="Ошибки" value={result.stats.errors} color="red" />
        <StatCard label="Предупреждения" value={result.stats.warnings} color="yellow" />
        <StatCard label="Информация" value={result.stats.infos} color="green" />
      </div>

      {/* Фильтры */}
      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
          {(['all', 'error', 'warning', 'info'] as const).map(type => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filter === type
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
            >
              {type === 'all' ? 'Все' : type === 'error' ? '❌ Ошибки' : type === 'warning' ? '⚠️ Предупреждения' : 'ℹ️ Инфо'}
            </button>
          ))}
        </div>

        <div className="flex gap-1 bg-gray-800 rounded-lg p-1 overflow-x-auto">
          <button
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'bg-purple-600 text-white'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            }`}
          >
            Все категории
          </button>
          {(Object.keys(categoryLabels) as ErrorCategory[]).map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
            >
              {categoryIcons[cat]} {categoryLabels[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Конфликты */}
      {result.conflicts.length > 0 && (
        <div className="bg-red-900/20 border border-red-700/50 rounded-xl p-4">
          <h3 className="text-lg font-bold text-red-400 flex items-center gap-2 mb-3">
            <XCircle className="w-5 h-5" />
            Обнаружены конфликты между модами ({result.conflicts.length})
          </h3>
          <div className="space-y-2">
            {result.conflicts.map((conflict, i) => (
              <div key={i} className="bg-gray-900/50 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                    conflict.severity === 'high' ? 'bg-red-600 text-white' :
                    conflict.severity === 'medium' ? 'bg-yellow-600 text-white' :
                    'bg-blue-600 text-white'
                  }`}>
                    {conflict.severity === 'high' ? 'ВЫСОКИЙ' : conflict.severity === 'medium' ? 'СРЕДНИЙ' : 'НИЗКИЙ'}
                  </span>
                  <span className="text-sm text-gray-300">
                    {conflict.mods.join(' ↔ ')}
                  </span>
                </div>
                <div className="text-xs text-gray-400">
                  Конфликтующих файлов: {conflict.files.length}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {conflict.files.slice(0, 5).map((f, j) => (
                      <span key={j} className="px-2 py-0.5 bg-gray-700 rounded text-gray-300">
                        {f}
                      </span>
                    ))}
                    {conflict.files.length > 5 && (
                      <span className="px-2 py-0.5 text-gray-500">
                        +{conflict.files.length - 5} ещё
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ошибки по модам */}
      <div className="space-y-3">
        <h3 className="text-lg font-bold text-gray-200">
          Результаты проверки ({filteredErrors.length} записей)
        </h3>

        {result.mods.map(mod => {
          const modErrors = errorsByMod.get(mod.id) || [];
          if (modErrors.length === 0 && filter === 'all') return null;

          const isExpanded = expandedMods.has(mod.id);
          const errorCount = modErrors.filter(e => e.type === 'error').length;
          const warnCount = modErrors.filter(e => e.type === 'warning').length;

          return (
            <div key={mod.id} className="bg-gray-800/50 border border-gray-700 rounded-xl overflow-hidden">
              <button
                onClick={() => toggleMod(mod.id)}
                className="w-full flex items-center gap-3 p-4 hover:bg-gray-700/30 transition-colors"
              >
                {isExpanded ? (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                )}
                <div className="flex-1 text-left">
                  <span className="font-semibold text-gray-200">{mod.name}</span>
                  {mod.version && (
                    <span className="text-xs text-gray-500 ml-2">v{mod.version}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {errorCount > 0 && (
                    <span className="px-2 py-0.5 bg-red-600/20 text-red-400 rounded text-xs font-medium">
                      {errorCount} ошибок
                    </span>
                  )}
                  {warnCount > 0 && (
                    <span className="px-2 py-0.5 bg-yellow-600/20 text-yellow-400 rounded text-xs font-medium">
                      {warnCount} предупреждений
                    </span>
                  )}
                  {modErrors.length === 0 && (
                    <span className="px-2 py-0.5 bg-green-600/20 text-green-400 rounded text-xs font-medium">
                      ✓ OK
                    </span>
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-gray-700 p-4 space-y-2">
                  {/* Информация о моде */}
                  <div className="mb-3 p-3 bg-gray-900/50 rounded-lg">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                      <div>
                        <span className="text-gray-500">Версия:</span>
                        <span className="text-gray-300 ml-1">{mod.version || 'не указана'}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Поддерж. версия:</span>
                        <span className="text-gray-300 ml-1">{mod.supportedVersion || 'не указана'}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Файлов:</span>
                        <span className="text-gray-300 ml-1">{mod.files.length}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Зависимости:</span>
                        <span className="text-gray-300 ml-1">{mod.dependencies.length || 'нет'}</span>
                      </div>
                    </div>
                    {mod.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {mod.tags.map((tag, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-600/20 text-purple-300 rounded text-xs">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Список ошибок */}
                  {modErrors.length === 0 ? (
                    <p className="text-green-400 text-sm">✅ Проблем не обнаружено</p>
                  ) : (
                    modErrors.map(err => <ErrorItem key={err.id} error={err} />)
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ErrorItem({ error }: { error: ValidationError }) {
  const icon = error.type === 'error' ? (
    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
  ) : error.type === 'warning' ? (
    <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
  ) : (
    <Info className="w-4 h-4 text-blue-400 shrink-0" />
  );

  const bgColor = error.type === 'error'
    ? 'bg-red-900/10 border-red-800/30'
    : error.type === 'warning'
    ? 'bg-yellow-900/10 border-yellow-800/30'
    : 'bg-blue-900/10 border-blue-800/30';

  return (
    <div className={`p-3 rounded-lg border ${bgColor}`}>
      <div className="flex items-start gap-2">
        {icon}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs px-1.5 py-0.5 bg-gray-700 rounded text-gray-300">
              {categoryIcons[error.category]} {categoryLabels[error.category]}
            </span>
            {error.file && (
              <span className="text-xs text-gray-500 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                {error.file}{error.line ? `:${error.line}` : ''}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-200 mt-1">{error.message}</p>
          {error.suggestion && (
            <p className="text-xs text-gray-400 mt-1 italic">💡 {error.suggestion}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    blue: 'from-blue-600/20 to-blue-800/20 border-blue-700/50 text-blue-400',
    gray: 'from-gray-600/20 to-gray-800/20 border-gray-700/50 text-gray-400',
    red: 'from-red-600/20 to-red-800/20 border-red-700/50 text-red-400',
    yellow: 'from-yellow-600/20 to-yellow-800/20 border-yellow-700/50 text-yellow-400',
    green: 'from-green-600/20 to-green-800/20 border-green-700/50 text-green-400',
  };

  return (
    <div className={`bg-gradient-to-br ${colors[color]} border rounded-xl p-4 text-center`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs opacity-75 mt-1">{label}</div>
    </div>
  );
}
