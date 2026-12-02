import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { authState } from '../auth.js';
import { folderIdsOf, isBoardMember, peopleStore, personName } from '../people.js';
import Avatar from './Avatar.jsx';
import { SEARCH_FROM, SearchField } from './FolderFilter.jsx';
import Modal from './Modal.jsx';

const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
);

/** People of the board, and the signed-in user even before the list is loaded. */
export function useBoardPeople() {
  const people = useSyncExternalStore(peopleStore.subscribe, peopleStore.get);
  const me = useSyncExternalStore(authState.subscribe, authState.get).user;
  const list = me && !people.some((p) => p.id === me.id) ? [...people, { ...me, owner: false, folders: [] }] : people;
  return { people: list, meId: me?.id ?? null };
}

/** Profile by user id; missing entries are treated as former participants. */
export const personOf = (people, id) => people.find((p) => p.id === id)
  ?? { id, name: null, email: null, picture: null, alumni: true };

const ALUMNI_HINT = 'Участник больше не имеет доступа к доске';

/** «Я» for the signed-in user, else the name. */
export const personLabel = (person, meId) => (person.id === meId ? 'Я' : personName(person));

export function PersonPicker({ people, meId, value, hint, onPick }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const found = needle
    ? people.filter((p) => [p.name, p.email].some((t) => t?.toLowerCase().includes(needle)))
    : people;
  return (
  <>
      {hint && <p className="fp-hint">{hint}</p>}
      {people.length >= SEARCH_FROM && <SearchField placeholder="Поиск участника" value={query} onChange={setQuery} />}
      <ul className="fp-list ff-list">
        {found.length === 0 && <li className="fp-empty">Никого не найдено</li>}
        {found.map((p) => {
          const chosen = p.id === value;
          return (
            <li key={p.id} className={`fp-row ${chosen ? 'fp-row-selected' : ''}`}>
              <button type="button" className="fp-pick" onClick={() => onPick(p.id)}>
                <Avatar user={p} size={28} />
                <span className="fp-text">
                  <span className="fp-name">{personLabel(p, meId)}</span>
                  {p.alumni ? <span className="fp-meta">Больше не в доске</span>
                    : p.id === meId ? <span className="fp-meta">{personName(p)}</span>
                      : p.email && p.name && <span className="fp-meta">{p.email}</span>}
                </span>
                {chosen && <span className="fp-check"><CheckIcon /></span>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PersonDialog({ title, people, meId, value, hint, onPick, onClose }) {
  return (
    <Modal title={title} onClose={onClose} className="folder-picker folder-filter-sheet" closeButton>
      <PersonPicker people={people} meId={meId} value={value} hint={hint}
        onPick={(id) => { onPick(id); onClose(); }} />
      <div className="actions fp-actions">
        <button type="button" className="btn" onClick={onClose}>Отмена</button>
      </div>
    </Modal>
  );
}

/** One person field in the card modal tab (author or assignee). */
export function CardPersonTab({ folderId, authorId, assigneeId, mode, onAuthor, onAssignee, readOnly }) {
  const { people, meId } = useBoardPeople();
  const sees = people.filter((p) => isBoardMember(p) && (p.owner || p.id === meId || folderIdsOf(p).includes(folderId)));
  const holderId = assigneeId || authorId;
  const current = mode === 'author' ? authorId : holderId;
  const options = (id) => (id && !sees.some((p) => p.id === id) ? [...sees, personOf(people, id)] : sees);
  if (mode === 'author' && !authorId && !onAuthor) return null;
  if (readOnly || (mode === 'author' ? !onAuthor : !onAssignee)) {
    const person = personOf(people, current);
    return person.id ? <PersonChip label={mode === 'author' ? 'Автор' : 'На ком'} person={person} meId={meId} /> : (
      <p className="muted card-tab-empty">Не задано.</p>
    );
  }
  const hint = mode === 'assignee' ? 'Кто сейчас занимается карточкой. По умолчанию — автор.' : null;
  const onPick = mode === 'author'
    ? (id) => onAuthor(id)
    : (id) => onAssignee(id === authorId ? null : id);
  return (
    <PersonPicker people={options(current)} meId={meId} value={current} hint={hint}
      onPick={(id) => onPick(id)} />
  );
}

function PersonChip({ label, person, meId, onClick }) {
  const hint = person.alumni ? ALUMNI_HINT : undefined;
  const content = (
    <>
      <span className="cp-label">{label}</span>
      <Avatar user={person} size={18} />
      <span className="cp-name">{personLabel(person, meId)}</span>
    </>
  );
  return onClick
    ? <button type="button" className="cp-chip" title={hint} aria-haspopup="dialog" onClick={onClick}>{content}</button>
    : <span className="cp-chip" title={hint}>{content}</span>;
}

/**
 * A quiet line of the card: its author and who has it now (`assigneeId` null: the author).
 * Without `onAuthor` / `onAssignee` it is read only. The choice is among those who see `folderId`.
 */
export default function CardPeople({ folderId, authorId, assigneeId, onAuthor, onAssignee }) {
  const { people, meId } = useBoardPeople();
  const [picking, setPicking] = useState(null);
  const sees = people.filter((p) => isBoardMember(p) && (p.owner || p.id === meId || folderIdsOf(p).includes(folderId)));
  const holderId = assigneeId || authorId;
  const options = (current) => (current && !sees.some((p) => p.id === current) ? [...sees, personOf(people, current)] : sees);
  if (!authorId && !onAuthor) return null;

  return (
    <div className="card-people">
      {authorId && (
        <PersonChip label="Автор" person={personOf(people, authorId)} meId={meId}
          onClick={onAuthor && (() => setPicking('author'))} />
      )}
      {holderId && (
        <PersonChip label="На ком" person={personOf(people, holderId)} meId={meId}
          onClick={onAssignee && (() => setPicking('assignee'))} />
      )}
      {picking && createPortal(
        picking === 'author' ? (
          <PersonDialog title="Автор" people={options(authorId)} meId={meId} value={authorId}
            onPick={onAuthor} onClose={() => setPicking(null)} />
        ) : (
          <PersonDialog title="На ком карточка" people={options(holderId)} meId={meId} value={holderId}
            hint="Кто сейчас занимается карточкой. По умолчанию — автор."
            onPick={(id) => onAssignee(id === authorId ? null : id)} onClose={() => setPicking(null)} />
        ),
        document.body,
      )}
    </div>
  );
}
