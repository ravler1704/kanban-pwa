import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { checklistItems } from '../checklist.js';
import { dependsOnOf } from '../dependencies.js';
import { uploadStore } from '../files.js';
import { CARD_TAB_ICONS } from '../menuIcons.js';
import Attachments from './Attachments.jsx';
import CardDependencies from './CardDependencies.jsx';
import Checklist from './Checklist.jsx';
import DeadlineField from './DeadlineField.jsx';
import ReminderField from './ReminderField.jsx';

function TabIcon({ path }) {
  return (
    <svg className="card-tab-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function tabBadge(id, { title, reminders, dueAt, card, uploading }) {
  if (id === 'main') return (title?.trim()) ? '•' : null;
  if (!card && id !== 'reminders' && id !== 'deadline') return null;
  switch (id) {
    case 'reminders':
      return reminders.length > 0 ? String(reminders.length) : null;
    case 'deadline':
      return dueAt != null ? '✓' : null;
    case 'checklist': {
      const items = checklistItems(card);
      if (!items.length) return null;
      const done = items.filter((i) => i.done).length;
      return `${done}/${items.length}`;
    }
    case 'dependencies': {
      const n = dependsOnOf(card).length;
      return n > 0 ? String(n) : null;
    }
    case 'files': {
      const n = card.attachments?.length ?? 0;
      return n > 0 ? String(n) : uploading ? '…' : null;
    }
    default:
      return null;
  }
}

/**
 * Left sidebar (like Telegram) + one panel: `main` is the first tab with title, description, board, etc.
 */
export default function CardExtraFields({
  main,
  title = '',
  reminders, onReminders, dueAt, onDueAt, card,
  cardsForDeps, onOpenCard, readOnly = false,
}) {
  const uploading = useSyncExternalStore(
    uploadStore.subscribe, uploadStore.get,
  ).some((u) => u.cardId === card?.id);
  const props = { title, reminders, dueAt, card, uploading };

  const tabs = useMemo(() => {
    const base = [
      { id: 'main', label: 'Основное', icon: CARD_TAB_ICONS.main },
      { id: 'reminders', label: 'Напоминания', icon: CARD_TAB_ICONS.reminders },
    ];
    if (onDueAt || readOnly) base.push({ id: 'deadline', label: 'Дедлайн', icon: CARD_TAB_ICONS.deadline });
    if (card) {
      base.push(
        { id: 'checklist', label: 'Подзадачи', icon: CARD_TAB_ICONS.checklist },
        { id: 'dependencies', label: 'Зависимости', icon: CARD_TAB_ICONS.dependencies },
        { id: 'files', label: 'Файлы', icon: CARD_TAB_ICONS.files },
      );
    }
    return base;
  }, [card, onDueAt, readOnly]);

  const [tab, setTab] = useState('main');
  useEffect(() => {
    if (!tabs.some((t) => t.id === tab)) setTab('main');
  }, [tabs, tab]);

  const panelEmpty = (id) => {
    if (id === 'checklist' && readOnly && !checklistItems(card).length) {
      return <p className="muted card-tab-empty">Нет подзадач.</p>;
    }
    if (id === 'dependencies' && readOnly && !dependsOnOf(card).length) {
      return <p className="muted card-tab-empty">Нет зависимостей.</p>;
    }
    if (id === 'files' && readOnly && !(card?.attachments?.length) && !uploading) {
      return <p className="muted card-tab-empty">Нет файлов.</p>;
    }
    return null;
  };

  return (
    <div className="card-extra-tabs card-extra-tabs--side">
      <div className="card-tab-rail" role="tablist" aria-label="Разделы карточки">
        {tabs.map((t) => {
          const badge = tabBadge(t.id, props);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`card-tab-item ${tab === t.id ? 'card-tab-item-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <TabIcon path={t.icon} />
              <span className="card-tab-label">{t.label}</span>
              {badge != null && <span className="card-tab-badge">{badge}</span>}
            </button>
          );
        })}
      </div>
      <div className="card-tab-panel" role="tabpanel">
        {tab === 'main' && <div className="card-main-panel">{main}</div>}
        {tab === 'reminders' && (
          readOnly && !reminders.length
            ? <p className="muted card-tab-empty">Нет напоминаний.</p>
            : <ReminderField value={reminders} onChange={onReminders} inTabs readOnly={readOnly} />
        )}
        {tab === 'deadline' && onDueAt && (
          readOnly && dueAt == null
            ? <p className="muted card-tab-empty">Дедлайн не задан.</p>
            : <DeadlineField value={dueAt ?? null} onChange={onDueAt} inTabs readOnly={readOnly} />
        )}
        {tab === 'checklist' && card && (panelEmpty('checklist') ?? (
          <Checklist card={card} readOnly={readOnly} inTabs />
        ))}
        {tab === 'dependencies' && card && (panelEmpty('dependencies') ?? (
          <CardDependencies card={card} cards={cardsForDeps ?? []} readOnly={readOnly} onOpen={onOpenCard} inTabs />
        ))}
        {tab === 'files' && card && (panelEmpty('files') ?? (
          <Attachments card={card} readOnly={readOnly} inTabs />
        ))}
      </div>
    </div>
  );
}