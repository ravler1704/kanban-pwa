import { useMemo, useState } from 'react';
import { setCardDependsOn } from '../actions.js';
import { withoutLinks } from '../links.js';
import {
  canAddDependency, dependsOnOf, dependencyTitle, pendingDependencies,
} from '../dependencies.js';

function matchCard(card, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const title = withoutLinks(card.title).toLowerCase();
  const num = card.number ? `#${card.number}` : '';
  return title.includes(q) || num.includes(q);
}

/**
 * Cards this task waits on. Saves via `updateCard` like the checklist.
 * With `onCollapse`, stays open like other card fields (see CardExtraFields).
 */
export default function CardDependencies({ card, cards, readOnly, onOpen, onCollapse, inTabs = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const ids = dependsOnOf(card);
  const pending = pendingDependencies(card, cardById);
  const expanded = inTabs || onCollapse ? true : open;

  if (readOnly && !ids.length) return null;

  const add = (depId) => {
    if (!canAddDependency(card.id, depId, cardById)) return;
    setCardDependsOn(card.id, [...ids, depId]);
    setQuery('');
  };
  const remove = (depId) => setCardDependsOn(card.id, ids.filter((id) => id !== depId));

  const choices = cards
    .filter((c) => c.id !== card.id && !c.deleted && !c.purged && !ids.includes(c.id))
    .filter((c) => matchCard(c, query))
    .filter((c) => canAddDependency(card.id, c.id, cardById))
    .slice(0, 12);

  return (
    <section className="dependencies" aria-label="Зависимости">
      {!inTabs && (
        <div className="attachments-head">
          <h3 className="attachments-title">Зависимости{ids.length > 0 && ` · ${ids.length}`}</h3>
          {onCollapse && !ids.length && (
            <button type="button" className="btn btn-small" onClick={onCollapse}>Убрать</button>
          )}
          {!onCollapse && (!readOnly || ids.length > 0) && (
            <button type="button" className="btn btn-small" onClick={() => setOpen((v) => !v)}
              aria-expanded={open}>
              {open ? 'Свернуть' : ids.length ? 'Показать' : 'Добавить'}
            </button>
          )}
        </div>
      )}
      {expanded && (
        <>
          {ids.length === 0 && (
            <p className="muted dependency-empty">
              Укажите карточки, которые нужно сделать раньше. Пока они не выполнены, задачу можно переносить по колонкам, но нельзя отметить выполненной.
            </p>
          )}
          {ids.length > 0 ? (
            <ul className="dependency-list">
              {ids.map((id) => {
                const dep = cardById.get(id);
                const waiting = pending.includes(id);
                return (
                  <li key={id} className={waiting ? 'dependency-item-wait' : 'dependency-item-done'}>
                    <button type="button" className="dependency-link" onClick={() => onOpen?.(id)}>
                      {dep?.number != null && <span className="dependency-num">#{dep.number} </span>}
                      {dependencyTitle(dep)}
                    </button>
                    {waiting
                      ? <span className="dependency-state">ожидает</span>
                      : <span className="dependency-state dependency-state-ok">готово</span>}
                    {!readOnly && (
                      <button type="button" className="btn btn-small dependency-remove" aria-label="Убрать зависимость"
                        onClick={() => remove(id)}>×</button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          {pending.length > 0 && (
            <p className="notice dependency-hint">
              Пока не выполнены зависимости, задачу нельзя отметить выполненной.
            </p>
          )}
          {!readOnly && (
            <div className="dependency-add">
              <input type="search" className="dependency-search" placeholder="Найти карточку, которую нужно сделать раньше"
                aria-label="Найти карточку, которую нужно сделать раньше" value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)} />
              {(focused || query.trim()) && choices.length > 0 && (
                <ul className="dependency-pick">
                  {choices.map((c) => (
                    <li key={c.id}>
                      <button type="button" className="dependency-pick-btn" onMouseDown={(e) => e.preventDefault()}
                        onClick={() => add(c.id)}>
                        {c.number != null && <span className="dependency-num">#{c.number} </span>}
                        {dependencyTitle(c)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {(focused || query.trim()) && choices.length === 0 && (
                <p className="muted dependency-no-match">
                  {query.trim() ? 'Ничего не найдено' : 'Нет карточек, которые можно добавить'}
                </p>
              )}
            </div>
          )}
        </>
      )}
      {!expanded && pending.length > 0 && (
        <p className="muted dependency-collapsed">Ждёт {pending.length} {pending.length === 1 ? 'задачу' : 'задачи'}</p>
      )}
    </section>
  );
}