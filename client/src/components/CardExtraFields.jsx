import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { checklistItems } from '../checklist.js';
import { dependsOnOf } from '../dependencies.js';
import { uploadStore } from '../files.js';
import Markdown from './Markdown.jsx';
import Attachments from './Attachments.jsx';
import CardDependencies from './CardDependencies.jsx';
import Checklist from './Checklist.jsx';
import DescriptionField from './DescriptionField.jsx';
import DeadlineField from './DeadlineField.jsx';
import ReminderField from './ReminderField.jsx';

function tabBadge(id, { description, reminders, dueAt, card, uploading }) {
  if (!card && id !== 'description' && id !== 'reminders' && id !== 'deadline') return null;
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
      const n = (card.attachments?.length ?? 0) + (uploading ? 1 : 0);
      return n > 0 ? String(card.attachments?.length ?? 0) : uploading ? '…' : null;
    }
    default:
      return description?.trim() ? '✓' : null;
  }
}

/**
 * Description, reminders, deadline and (for an existing `card`) subtasks, dependencies and files —
 * one tab bar and a single panel (replaces the row of «+ …» buttons).
 */
export default function CardExtraFields({
  description, onDescription, reminders, onReminders, dueAt, onDueAt, descriptionRows, card,
  cardsForDeps, onOpenCard, readOnly = false,
}) {
  const uploading = useSyncExternalStore(
    uploadStore.subscribe, uploadStore.get,
  ).some((u) => u.cardId === card?.id);
  const props = { description, reminders, dueAt, card, uploading };

  const tabs = useMemo(() => {
    const base = [
      { id: 'description', label: 'Описание' },
      { id: 'reminders', label: 'Напоминания' },
    ];
    if (onDueAt || readOnly) base.push({ id: 'deadline', label: 'Дедлайн' });
    if (card) {
      base.push(
        { id: 'checklist', label: 'Подзадачи' },
        { id: 'dependencies', label: 'Зависимости' },
        { id: 'files', label: 'Файлы' },
      );
    }
    return base;
  }, [card, onDueAt, readOnly, dueAt]);

  const firstWithContent = useMemo(() => {
    const order = ['description', 'reminders', 'deadline', 'checklist', 'dependencies', 'files'];
    for (const id of order) {
      if (!tabs.some((t) => t.id === id)) continue;
      if (id === 'description' && description?.trim()) return id;
      if (id === 'reminders' && reminders.length) return id;
      if (id === 'deadline' && dueAt != null) return id;
      if (id === 'checklist' && checklistItems(card).length) return id;
      if (id === 'dependencies' && dependsOnOf(card).length) return id;
      if (id === 'files' && ((card?.attachments?.length ?? 0) > 0 || uploading)) return id;
    }
    return 'description';
  }, [tabs, description, reminders, dueAt, card, uploading]);

  const [tab, setTab] = useState(firstWithContent);
  useEffect(() => {
    if (!tabs.some((t) => t.id === tab)) setTab(firstWithContent);
  }, [tabs, tab, firstWithContent]);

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
    <div className="card-extra-tabs">
      <div className="tabs card-tabs" role="tablist" aria-label="Разделы карточки">
        {tabs.map((t) => {
          const badge = tabBadge(t.id, props);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'tab-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {badge != null && <span className="card-tab-badge">{badge}</span>}
            </button>
          );
        })}
      </div>
      <div className="card-tab-panel" role="tabpanel">
        {tab === 'description' && (
          readOnly ? (
            description?.trim()
              ? <div className="card-tab-readonly"><Markdown text={description} /></div>
              : <p className="muted card-tab-empty">Нет описания.</p>
          ) : (
            <DescriptionField
              value={description}
              onChange={onDescription}
              rows={descriptionRows}
              inTabs
            />
          )
        )}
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