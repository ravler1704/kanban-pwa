import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { editColumnSet, renameColumnSet } from '../actions.js';
import { db } from '../db.js';
import Modal from './Modal.jsx';
import PublishTemplateDialog from './PublishTemplateDialog.jsx';
import { authState } from '../auth.js';
import { useOpenSpace } from './Spaces.jsx';

const svg = (d) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const UP = 'm6 15 6-6 6 6';
const DOWN = 'm6 9 6 6 6-6';
const REMOVE = 'M18 6 6 18M6 6l12 12';
const TO_TOP = 'M5 4h14M12 20V9m-5 5 5-5 5 5';
const TO_BOTTOM = 'M5 20h14M12 4v11m-5-5 5 5 5-5';

let lastKey = 0;
const rowOf = (c) => ({ key: c.id, id: c.id, name: c.name, addToTop: !!c.addToTop, wipLimit: c.wipLimit ?? null });

/** Edits the columns of one board (`folder`); changes apply only to that board. */
export default function ColumnsDraftDialog({ model, setId, folder, folders, onClose }) {
  const original = model.columnsOf(setId);
  const [rows, setRows] = useState(() => original.map(rowOf));
  const [newName, setNewName] = useState('');
  const [moves, setMoves] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const space = useOpenSpace();
  const signedIn = authState.get().status === 'signedIn';
  const set = model.sets.find((s) => s.id === setId);

  const counts = useLiveQuery(async () => {
    const ids = new Set(original.map((c) => c.id));
    const out = {};
    await db.cards.each((c) => {
      if (!c.deleted && ids.has(c.columnId)) out[c.columnId] = (out[c.columnId] ?? 0) + 1;
    });
    return out;
  }, [original.map((c) => c.id).join()]) ?? {};

  const removed = original.filter((c) => !rows.some((r) => r.id === c.id));
  const withCards = removed.filter((c) => counts[c.id] > 0);
  const targetOf = (c) => (rows.some((r) => r.key === moves[c.id]) ? moves[c.id] : rows[0]?.key);
  const valid = rows.length > 0 && rows.every((r) => r.name.trim());
  const changed = removed.length > 0 || rows.length !== original.length
    || rows.some((r, i) => r.id !== original[i]?.id || r.name.trim() !== original[i].name
      || r.addToTop !== Boolean(original[i].addToTop) || (r.wipLimit ?? null) !== (original[i]?.wipLimit ?? null));

  const patch = (key, p) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const move = (i, d) => setRows((list) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    return next;
  });
  const remove = (key) => setRows((list) => list.filter((r) => r.key !== key));
  function add(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    lastKey += 1;
    setRows((list) => [...list, { key: `new-${lastKey}`, id: null, name: name.slice(0, 100), addToTop: false, wipLimit: null }]);
    setNewName('');
  }

  async function save() {
    const clean = rows.map((r) => ({
      ...r,
      name: r.name.trim().slice(0, 100),
      wipLimit: r.wipLimit > 0 ? Math.min(999, Math.floor(r.wipLimit)) : null,
    }));
    const chosen = Object.fromEntries(removed.map((c) => [c.id, targetOf(c)]));
    setSaving(true);
    setError(null);
    try {
      if (changed) {
        await editColumnSet(setId, clean, chosen, folder?.id ?? null);
        if (folder && set?.name !== folder.name) await renameColumnSet(setId, folder.name.slice(0, 100));
      }
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={folder ? `Колонки «${folder.name}»` : 'Колонки доски'} onClose={onClose} className="columns-draft" closeButton>
      <p className="muted columns-draft-hint">
        Стрелка у колонки — куда ставить новые карточки: в начало или в конец. WIP — лимит активных карточек.
      </p>
      <ol className="draft-columns">
        {rows.map((r, i) => (
          <li key={r.key} className="draft-column">
            <input className="manage-input" value={r.name} maxLength={100} aria-label={`Название колонки ${i + 1}`}
              onChange={(e) => patch(r.key, { name: e.target.value })} />
            <input className="manage-input draft-wip" type="number" min={1} max={999} step={1}
              value={r.wipLimit ?? ''} placeholder="WIP" title="WIP-лимит (пусто — без лимита)"
              aria-label={`WIP-лимит колонки ${i + 1}`}
              onChange={(e) => patch(r.key, { wipLimit: e.target.value === '' ? null : Number(e.target.value) })} />
            <button type="button" className={`btn btn-small btn-icon-only ${r.addToTop ? 'active' : ''}`}
              title={r.addToTop ? 'Новые карточки — в начало колонки' : 'Новые карточки — в конец колонки'}
              aria-label={r.addToTop ? 'Новые карточки в начало' : 'Новые карточки в конец'} aria-pressed={r.addToTop}
              onClick={() => patch(r.key, { addToTop: !r.addToTop })}>{svg(r.addToTop ? TO_TOP : TO_BOTTOM)}</button>
            <button type="button" className="btn btn-small btn-icon-only" title="Выше (левее на доске)" aria-label="Выше"
              disabled={i === 0} onClick={() => move(i, -1)}>{svg(UP)}</button>
            <button type="button" className="btn btn-small btn-icon-only" title="Ниже (правее на доске)" aria-label="Ниже"
              disabled={i === rows.length - 1} onClick={() => move(i, 1)}>{svg(DOWN)}</button>
            <button type="button" className="btn btn-small btn-icon-only btn-danger" title="Удалить колонку"
              aria-label="Удалить колонку" disabled={rows.length === 1} onClick={() => remove(r.key)}>{svg(REMOVE)}</button>
          </li>
        ))}
      </ol>
      <form className="manage-add draft-add" onSubmit={add}>
        <input className="manage-input" value={newName} maxLength={100} placeholder="Новая колонка"
          aria-label="Новая колонка" onChange={(e) => setNewName(e.target.value)} />
        <button type="submit" className="btn" disabled={!newName.trim()}>Добавить</button>
      </form>
      {withCards.length > 0 && rows.length > 0 && (
        <div className="draft-moves">
          {withCards.map((c) => (
            <label key={c.id} className="field">
              <span className="field-label">Карточки из «{c.name}» ({counts[c.id]}) перенести в</span>
              <select className="select" value={targetOf(c)}
                onChange={(e) => setMoves((m) => ({ ...m, [c.id]: e.target.value }))}>
                {rows.map((r) => <option key={r.key} value={r.key}>{r.name.trim() || 'Без названия'}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      <div className="actions">
        {signedIn && valid && (
          <button type="button" className="btn btn-labeled" onClick={() => setPublishing(true)}
            title="Опубликовать настройки колонок в общей витрине">
            Опубликовать шаблон…
          </button>
        )}
        <span className="spacer" />
        <button type="button" className="btn" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-primary" disabled={!valid || !changed || saving}
          title={!valid ? 'У каждой колонки должно быть название' : undefined}
          onClick={save}>Сохранить</button>
      </div>
      {error && <p className="login-error">{error}</p>}
      {publishing && (
        <PublishTemplateDialog setName={folder?.name ?? set?.name ?? 'Колонки'} rows={rows}
          originalColumns={original} folder={folder} folders={folders} space={space}
          onClose={(ok) => {
            setPublishing(false);
            if (ok) alert('Шаблон опубликован. Он появился в витрине шаблонов.');
          }} />
      )}
    </Modal>
  );
}