import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight } from 'lucide-react';

interface Tip {
  title: string;
  category: string;
  content: string;
  code?: string;
}

const tips: Tip[] = [
  {
    title: 'Несовпадение скобок',
    category: 'Синтаксис',
    content: 'Самая частая ошибка. Каждая открывающая скобка { должна иметь закрывающую }. Проверяйте вложенность блоков.',
    code: `# ПРАВИЛЬНО:
event = {
  id = my_event.1
  trigger = {
    is_country_type = default
  }
}

# НЕПРАВИЛЬНО (не хватает закрывающей скобки):
event = {
  id = my_event.1
  trigger = {
    is_country_type = default
`,
  },
  {
    title: 'Формат файла локализации',
    category: 'Локализация',
    content: 'Файлы локализации должны начинаться с указания языка и использовать формат ключ:0 "значение".',
    code: `l_english:
 my_event_title:0 "My Event Title"
 my_event_desc:0 "This is the description with [Root.GetName] scope."
`,
  },
  {
    title: 'Конфликты файлов',
    category: 'Совместимость',
    content: 'Если два мода изменяют один и тот же файл, один перезапишет другой. Используйте append или создавайте патчи совместимости.',
    code: `# Вместо полной перезаписи файла:
# common/technology/00_tech.txt
# Используйте append в отдельном файле:
# common/technology/zzz_my_tech.txt

technology = {
  area = engineering
  tier = 2
  # ...
}
`,
  },
  {
    title: 'Версии игры',
    category: 'Совместимость',
    content: 'Всегда указывайте supported_version в .mod файле. Stellaris может отключить мод, если версия не совпадает.',
    code: `name = "My Mod"
version = "1.0"
supported_version = "3.12.*"
path = "mod/my_mod"
`,
  },
  {
    title: 'Уникальные ID событий',
    category: 'Скрипты',
    content: 'Каждое событие должно иметь уникальный ID в формате namespace.number. Дублирование ID приведёт к конфликтам.',
    code: `namespace = my_mod_events

# Каждый ID уникален:
event = {
  id = my_mod_events.1
  # ...
}

event = {
  id = my_mod_events.2
  # ...
}
`,
  },
  {
    title: 'Зависимости модов',
    category: 'Структура',
    content: 'Если ваш мод требует другой мод, укажите его в dependencies. Без этого мод может работать некорректно.',
    code: `name = "My Expansion"
version = "1.0"
supported_version = "3.12.*"
dependencies = {
  "Base Mod Name"
  "Another Required Mod"
}
path = "mod/my_expansion"
`,
  },
  {
    title: 'Кодировка файлов',
    category: 'Локализация',
    content: 'Все текстовые файлы модов должны быть в кодировке UTF-8 без BOM. BOM может вызвать проблемы с чтением файлов игрой.',
    code: `# В редакторе кода (VS Code, Notepad++):
# Сохранить как → UTF-8 (без BOM)
# НЕ используйте "UTF-8 with BOM"
`,
  },
  {
    title: 'mean_time_to_happen vs on_actions',
    category: 'Устаревшее',
    content: 'Использование mean_time_to_happen устарело. Рекомендуется использовать is_triggered_only = yes с системой on_actions.',
    code: `# СТАРЫЙ способ (не рекомендуется):
event = {
  id = my_event.1
  mean_time_to_happen = {
    months = 120
  }
}

# НОВЫЙ способ (рекомендуется):
event = {
  id = my_event.1
  is_triggered_only = yes
  trigger = {
    is_country_type = default
  }
}

# В on_actions:
on_monthly_pulse = {
  events = {
    my_event.1
  }
}
`,
  },
];

export default function ModdingTips() {
  const [expandedTips, setExpandedTips] = useState<Set<number>>(new Set());

  const toggleTip = (index: number) => {
    setExpandedTips(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  return (
    <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl p-5">
      <h3 className="text-lg font-bold text-gray-200 flex items-center gap-2 mb-4">
        <BookOpen className="w-5 h-5 text-purple-400" />
        Подсказки по моддингу Stellaris
      </h3>

      <div className="space-y-2">
        {tips.map((tip, index) => (
          <div key={index} className="bg-gray-900/30 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleTip(index)}
              className="w-full flex items-center gap-3 p-3 hover:bg-gray-700/20 transition-colors text-left"
            >
              {expandedTips.has(index) ? (
                <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
              )}
              <span className="text-sm font-medium text-gray-300 flex-1">{tip.title}</span>
              <span className="text-xs px-2 py-0.5 bg-purple-600/20 text-purple-300 rounded">
                {tip.category}
              </span>
            </button>

            {expandedTips.has(index) && (
              <div className="px-3 pb-3 border-t border-gray-700/50">
                <p className="text-sm text-gray-400 mt-2">{tip.content}</p>
                {tip.code && (
                  <pre className="mt-2 p-3 bg-gray-900 rounded-lg text-xs text-gray-300 overflow-x-auto border border-gray-700">
                    <code>{tip.code}</code>
                  </pre>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
