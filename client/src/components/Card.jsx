import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DoneMarks } from '../doneMarks.js';
import { setCardChecklist } from '../actions.js';
import { markDoneWithConfirm } from './UndoToast.jsx';
import { cardColor } from '../appearance.js';
import { usePointerHover } from '../pointerHover.js';
import { uploadStore } from '../files.js';
import { describeDeadline, isDeadlineOverdue } from '../deadlines.js';
import { cardReminders, nextReminder } from '../reminders.js';
import { splitTags, tagKey } from '../tags.js';
import { isWaitingOnDependencies, pendingDependencies, blockersMessage } from '../dependencies.js';
import CardMenu from './CardMenu.jsx';
import Markdown from './Markdown.jsx';

function formatReminder(ts) {
  const d = new Date(ts);
  const now = new Date();
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return `сегодня ${time}`;
  if (days === 1) return `завтра ${time}`;
  const date = d.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  });
  return `${date} ${time}`;
}

function FlagIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 22V4a1 1 0 0 1 .4-.8 1 1 0 0 1 1-.2l5.4 2.2a1 1 0 0 0 .4.1h9.4a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H10L4 8.8V22" />
    </svg>
  );
}

export function DeadlineBadge({ card }) {
  if (!card.dueAt) return null;
  const overdue = isDeadlineOverdue(card.dueAt, Date.now(), card.done);
  return (
    <span className={`card-deadline${overdue ? ' card-deadline-overdue' : ''}`} title="Дедлайн">
      <FlagIcon />
      {describeDeadline(card.dueAt)}
    </span>
  );
}

export function ReminderBadge({ card }) {
  const next = nextReminder(card, Date.now());
  if (!next) return null;
  const count = cardReminders(card).length;
  return (
    <span className={`card-reminder${next.past ? ' card-reminder-past' : ''}`}
      title={count > 1 ? `Напоминаний: ${count}` : 'Напоминание'}>
      <BellIcon />
      {formatReminder(next.time)}
      {next.repeat && ' ↻'}
      {count > 1 && <span className="card-reminder-more">+{count - 1}</span>}
    </span>
  );
}

function BellIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" /><path d="m8 12 3 3 5-6" />
    </svg>
  );
}

/** Done of all subtasks, if the card has any; with `onToggle` a button that shows or hides them (`open`). */
export function ChecklistBadge({ card, open = false, onToggle }) {
  const items = card.checklist ?? [];
  if (!items.length) return null;
  const done = items.filter((i) => i.done).length;
  const className = `card-checklist${done === items.length ? ' card-checklist-done' : ''}`;
  const content = <><CheckIcon />{done}/{items.length}</>;
  if (!onToggle) {
    return <span className={className} title={`Подзадачи: выполнено ${done} из ${items.length}`}>{content}</span>;
  }
  return (
    <button type="button" className={`${className} card-checklist-toggle`} aria-expanded={open}
      title={`Подзадачи: выполнено ${done} из ${items.length}. ${open ? 'Свернуть' : 'Показать'} список`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}>
      {content}
    </button>
  );
}

/** Trello's «mark complete» circle: green with a tick when the card is done; it pops when ticked here. */
export function DependencyBadge({ card, cardById }) {
  if (!cardById || !isWaitingOnDependencies(card, cardById)) return null;
  const n = pendingDependencies(card, cardById).length;
  const title = blockersMessage(card, cardById);
  return (
    <span className="card-depends" title={title ? `Ждёт: ${title}` : 'Ждёт другие задачи'}>
      <LinkIcon />
      {n > 1 ? n : 'Ждёт'}
    </span>
  );
}

function LinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L11 4" />
      <path d="M14 11a5 5 0 0 0-7.07 0L4.8 13.12a5 5 0 0 0 7.07 7.07L13 20" />
    </svg>
  );
}

export function DoneButton({ card, readOnly, className = '' }) {
  const [popping, setPopping] = useState(false);
  useEffect(() => {
    if (!popping) return undefined;
    const timer = setTimeout(() => setPopping(false), 1000);
    return () => clearTimeout(timer);
  }, [popping]);
  const done = Boolean(card.done);
  const label = done ? 'Выполнена — снять отметку' : 'Отметить выполненной';
  return (
    <button type="button" role="checkbox" aria-checked={done} disabled={readOnly}
      className={`done-btn${done ? ' done-btn-on' : ''}${popping ? ' done-btn-pop' : ''} ${className}`}
      title={readOnly ? (done ? 'Выполнена' : 'Не выполнена') : label} aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        setPopping(!done);
        markDoneWithConfirm(card);
      }}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle className="done-ring" cx="8" cy="8" r="6.75" />
        <path className="done-tick" d="M4.9 8.2 7 10.3l4.2-4.5" />
      </svg>
    </button>
  );
}

/** The card's subtasks right on the board; ticking one saves it (unless `readOnly`). */
function CardChecklist({ card, readOnly }) {
  const toggle = (id) => setCardChecklist(card.id,
    card.checklist.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  return (
    <ul className="card-checklist-list" onClick={(e) => e.stopPropagation()}>
      {card.checklist.map((item) => (
        <li key={item.id} className={item.done ? 'card-checklist-item-done' : undefined}>
          <label>
            <input type="checkbox" checked={item.done} disabled={readOnly} onChange={() => toggle(item.id)} />
            <span>{item.text ? <Markdown text={item.text} inline /> : <em className="muted">Без текста</em>}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function ClipIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

export function CommentIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

/** Files still uploading to the card (they continue after the editor is closed). */
function UploadBadge({ cardId }) {
  const uploads = useSyncExternalStore(uploadStore.subscribe, uploadStore.get).filter((u) => u.cardId === cardId);
  if (!uploads.length) return null;
  if (uploads.some((u) => u.error)) {
    return <span className="badge badge-conflict" title="Откройте карточку, чтобы посмотреть">Файл не загружен</span>;
  }
  const progress = uploads.reduce((sum, u) => sum + u.progress, 0) / uploads.length;
  return (
    <span className="card-uploading" title={uploads.map((u) => u.name).join(', ')}>
      <ClipIcon />
      Загрузка {uploads.length > 1 ? `${uploads.length} файлов ` : ''}{Math.round(progress * 100)}%
    </span>
  );
}

/**
 * Text with Markdown and its #tags as buttons that toggle the tag filter; `activeTags` are the
 * filtered tag keys. `inline`: one line (the title).
 */
function TaggedText({ text, inline, activeTags, onTag }) {
  return (
    <Markdown text={text} inline={inline}
      renderText={(part) => <Tags text={part} activeTags={activeTags} onTag={onTag} />} />
  );
}

function Tags({ text, activeTags, onTag }) {
  return splitTags(text).map((part, i) => {
    if (typeof part === 'string') return part;
    const active = activeTags.has(tagKey(part.tag));
    return (
      <button key={i} type="button" className={`tag ${active ? 'tag-active' : ''}`}
        title={active ? 'Убрать из фильтра' : 'Показать карточки с этим тегом'}
        onClick={(e) => {
          e.stopPropagation();
          onTag(part.tag);
        }}>
        #{part.tag}
      </button>
    );
  });
}

/** Id and height of the card being dragged: `dataTransfer` can't be read until the drop. */
export let draggedCardId = null;
export let draggedCardHeight = 0;
/**
 * Called in `dragstart`: the browser's drag image of a rounded element shows what's behind it in the corners
 * unless the element has its own layer while it's taken. Kept only for that moment, as a transform would move
 * the fixed menus inside it.
 */
export function layerForDragImage(el) {
  el.style.transform = 'translateZ(0)';
  setTimeout(() => {
    el.style.transform = '';
  });
}

export function setDraggedCard(id, height = draggedCardHeight) {
  draggedCardId = id;
  draggedCardHeight = height;
}

export default function Card({
  card, cardById, label, activeTags, onTag, readOnly, onOpen, onOpenLabel, prevColumn, nextColumn,
}) {
  const ref = useRef(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const { hovered, onPointerEnter, onPointerLeave } = usePointerHover();
  const classes = ['card'];
  if (card.conflict) classes.push('card-conflict');
  if (card.deleted) classes.push('card-deleted');
  if (hovered) classes.push('card-hovered');
  const doneShown = useContext(DoneMarks)(card) && !card.conflict && (!readOnly || Boolean(card.done));

  return (
    <article
      ref={ref}
      className={classes.join(' ')}
      data-card-id={card.id}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      draggable={!card.conflict && !readOnly}
      onDragStart={(e) => {
        draggedCardId = card.id;
        draggedCardHeight = e.currentTarget.offsetHeight;
        layerForDragImage(e.currentTarget);
        e.dataTransfer.setData('text/card-id', card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        draggedCardId = null;
      }}
      onClick={onOpen}
    >
      {cardColor(card) && <div className="card-cover" style={{ background: cardColor(card) }} />}
      {label && (
        <button className="card-label" title="Открыть" onClick={(e) => {
          e.stopPropagation();
          onOpenLabel();
        }}>
          {label}
        </button>
      )}
      <div className={`card-title-row${doneShown ? ' card-title-row-done' : ''}`}>
        {doneShown && <DoneButton card={card} readOnly={readOnly || card.deleted} className="card-done-btn" />}
        <div className="card-title done-slide">
          {card.title
            ? <TaggedText text={card.title} inline activeTags={activeTags} onTag={onTag} />
            : <em className="muted">Без названия</em>}
        </div>
      </div>
      {card.description && (
        <div className="card-desc"><TaggedText text={card.description} activeTags={activeTags} onTag={onTag} /></div>
      )}
      <div className="card-footer">
        <div className="card-badges">
          {card.number && <span className="card-number" title="Номер карточки">#{card.number}</span>}
          <DeadlineBadge card={card} />
          <ReminderBadge card={card} />
          <DependencyBadge card={card} cardById={cardById} />
          <ChecklistBadge card={card} open={checklistOpen} onToggle={() => setChecklistOpen(!checklistOpen)} />
          <UploadBadge cardId={card.id} />
          {card.attachments?.length > 0 && (
            <span className="card-files" title="Прикреплённые файлы">
              <ClipIcon />
              {card.attachments.length}
            </span>
          )}
          {card.comments && (
            <span className={`card-comments${card.comments.unread ? ' card-comments-unread' : ''}`}
              title={card.comments.unread ? `Новых комментариев: ${card.comments.unread}` : 'Комментарии'}>
              <CommentIcon />
              {card.comments.count}
            </span>
          )}
          {card.conflict && <span className="badge badge-conflict">Конфликт — нажмите, чтобы решить</span>}
          {!card.conflict && card.dirty === 1 && <span className="badge badge-pending">Не синхр.</span>}
        </div>
        {!card.conflict && (
          <div className="card-moves" onClick={(e) => e.stopPropagation()}>
            <CardMenu card={card} prevColumn={prevColumn} nextColumn={nextColumn} readOnly={readOnly}
              onOpen={onOpen} hoverRef={ref} />
          </div>
        )}
      </div>
      {checklistOpen && card.checklist?.length > 0 && (
        <CardChecklist card={card} readOnly={readOnly || Boolean(card.conflict) || card.deleted} />
      )}
    </article>
  );
}
