import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { CARD_COLORS } from '../appearance.js';
import { checklistItems } from '../checklist.js';
import { describeDeadline } from '../deadlines.js';
import { dependsOnOf } from '../dependencies.js';
import { uploadStore } from '../files.js';
import { CARD_TAB_ICONS } from '../menuIcons.js';
import Attachments from './Attachments.jsx';
import CardColorField from './CardColorField.jsx';
import CardDependencies from './CardDependencies.jsx';
import Avatar from './Avatar.jsx';
import { CardPersonTab, personLabel, personOf, useBoardPeople } from './CardPeople.jsx';
import Checklist from './Checklist.jsx';
import Comments, { HistoryToggle } from './Comments.jsx';
import DeadlineField from './DeadlineField.jsx';
import ReminderField from './ReminderField.jsx';

function TabIcon({ icon }) {
  const { paths = [], rects = [] } = icon ?? {};
  return (
    <svg className="card-tab-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {rects.map((r, i) => <rect key={`r${i}`} {...r} />)}
      {paths.map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

function TabRailGraphic({ id, icon, summaryProps }) {
  const { people, meId, authorId, assigneeId, color } = summaryProps;
  if (id === 'author') {
    const person = authorId ? personOf(people, authorId) : null;
    if (person?.id) {
      return <span className="card-tab-avatar"><Avatar user={person} size={20} /></span>;
    }
  }
  if (id === 'assignee') {
    const holderId = assigneeId || authorId;
    const person = holderId ? personOf(people, holderId) : null;
    if (person?.id) {
      return <span className="card-tab-avatar"><Avatar user={person} size={20} /></span>;
    }
  }
  if (id === 'color') {
    const swatch = CARD_COLORS.find((c) => c.id === color);
    if (swatch) {
      return <span className="color-swatch card-tab-swatch" style={{ background: swatch.value }} aria-hidden="true" />;
    }
    return <TabIcon icon={icon} />;
  }
  return <TabIcon icon={icon} />;
}

/** Short line under the label, like the filter fields' `picker-value`. */
function tabSummary(id, { title, reminders, dueAt, card, uploading, people, meId, authorId, assigneeId, color }) {
  const clip = (s, n = 36) => {
    const t = s.trim();
    return t.length > n ? `${t.slice(0, n)}…` : t;
  };
  switch (id) {
    case 'main':
      return title?.trim() ? clip(title) : 'Без названия';
    case 'reminders':
      return reminders.length ? `${reminders.length} шт.` : 'Не заданы';
    case 'deadline':
      return dueAt != null ? describeDeadline(dueAt) : 'Не задан';
    case 'checklist': {
      const items = checklistItems(card);
      if (!items.length) return 'Пусто';
      const done = items.filter((i) => i.done).length;
      return `${done} из ${items.length}`;
    }
    case 'dependencies': {
      const n = dependsOnOf(card).length;
      return n ? `${n} шт.` : 'Нет';
    }
    case 'files': {
      const n = card?.attachments?.length ?? 0;
      if (n) return `${n} шт.`;
      return uploading ? 'Загрузка…' : 'Нет';
    }
    case 'comments': {
      const n = card?.comments?.count ?? 0;
      const unread = card?.comments?.unread ?? 0;
      if (!n) return 'Нет';
      if (unread) return `${n} · ${unread} нов.`;
      return `${n} шт.`;
    }
    case 'author':
      return authorId ? personLabel(personOf(people, authorId), meId) : 'Не задан';
    case 'assignee': {
      const holderId = assigneeId || authorId;
      return holderId ? personLabel(personOf(people, holderId), meId) : 'Не задан';
    }
    case 'color':
      return color ? (CARD_COLORS.find((c) => c.id === color)?.name ?? color) : 'Без цвета';
    default:
      return '';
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
  folderId, authorId, assigneeId, onAuthor, onAssignee, color, onColor, showColorTab = true,
}) {
  const uploading = useSyncExternalStore(
    uploadStore.subscribe, uploadStore.get,
  ).some((u) => u.cardId === card?.id);
  const { people, meId } = useBoardPeople();
  const props = {
    title, reminders, dueAt, card, uploading, people, meId, authorId, assigneeId, color,
  };

  const tabs = useMemo(() => {
    const base = [
      { id: 'main', label: 'Основное', icon: CARD_TAB_ICONS.main },
    ];
    const showPeople = authorId || onAuthor || (readOnly && card?.authorId);
    if (showPeople) {
      base.push(
        { id: 'author', label: 'Автор' },
        { id: 'assignee', label: 'На ком' },
      );
    }
    if (showColorTab) base.push({ id: 'color', label: 'Цвет', icon: CARD_TAB_ICONS.color });
    base.push({ id: 'reminders', label: 'Напоминания', icon: CARD_TAB_ICONS.reminders });
    if (onDueAt || readOnly) base.push({ id: 'deadline', label: 'Дедлайн', icon: CARD_TAB_ICONS.deadline });
    if (card) {
      base.push(
        { id: 'checklist', label: 'Подзадачи', icon: CARD_TAB_ICONS.checklist },
        { id: 'dependencies', label: 'Зависимости', icon: CARD_TAB_ICONS.dependencies },
        { id: 'files', label: 'Файлы', icon: CARD_TAB_ICONS.files },
        { id: 'comments', label: 'Комментарии', icon: CARD_TAB_ICONS.comments },
      );
    }
    return base;
  }, [card, onDueAt, readOnly, authorId, onAuthor, showColorTab]);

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
      <div className="filters-dialog-list card-tab-rail" role="tablist" aria-label="Разделы карточки">
        {tabs.map((t) => {
          const on = tab === t.id;
          return (
            <div key={t.id} className="field folder-filter card-section-field">
              <button
                type="button"
                role="tab"
                aria-selected={on}
                className={`folder-field card-section-btn${on ? ' card-section-on' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <span className="picker-label">{t.label}</span>
                <span className="picker-value card-section-value">
                  <TabRailGraphic id={t.id} icon={t.icon} summaryProps={props} />
                  <span className="card-section-summary">{tabSummary(t.id, props)}</span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="card-tab-panel filter-screen" role="tabpanel">
        <div className={`card-tab-screen${tab === 'comments' ? ' card-tab-screen--comments' : ''}`}>
        {tab === 'main' && <div className="card-main-panel">{main}</div>}
        {tab === 'author' && folderId != null && (
          <CardPersonTab folderId={folderId} authorId={authorId} assigneeId={assigneeId}
            mode="author" onAuthor={onAuthor} onAssignee={onAssignee} readOnly={readOnly} />
        )}
        {tab === 'assignee' && folderId != null && (
          <CardPersonTab folderId={folderId} authorId={authorId} assigneeId={assigneeId}
            mode="assignee" onAuthor={onAuthor} onAssignee={onAssignee} readOnly={readOnly} />
        )}
        {tab === 'color' && (
          <CardColorField value={color ?? null} onChange={onColor ?? (() => {})} readOnly={readOnly || !onColor} />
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
        {tab === 'comments' && card && (
          <>
            <div className="comments-tab-toolbar"><HistoryToggle /></div>
            {readOnly && !card.comments?.count ? (
              <p className="muted card-tab-empty">Комментариев пока нет.</p>
            ) : (
              <Comments card={card} className="chat-embedded card-comments-tab" onOpenCard={onOpenCard} />
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
}