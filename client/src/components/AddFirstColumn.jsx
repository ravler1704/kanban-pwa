import { useState } from 'react';
import { createColumn } from '../actions.js';

/**
 * Inline prompt on an empty board: name the first column and add it in one step.
 */
export default function AddFirstColumn({ setId, onOpenColumns, className = '' }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const value = name.trim();
    if (!value || !setId || busy) return;
    setBusy(true);
    try {
      await createColumn(setId, value);
      setName('');
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`board-add-column ${className}`.trim()}>
      <p className="board-add-column-title">Пока нет колонок</p>
      <p className="muted board-add-column-hint">Добавьте первую — с неё начнутся карточки.</p>
      <form className="board-add-column-form" onSubmit={submit}>
        <input
          className="manage-input"
          value={name}
          maxLength={100}
          placeholder="Название колонки"
          aria-label="Название первой колонки"
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
          {busy ? 'Добавляем…' : 'Добавить колонку'}
        </button>
      </form>
      {onOpenColumns && (
        <button type="button" className="btn-link board-add-column-link" onClick={onOpenColumns}>
          Несколько колонок сразу…
        </button>
      )}
    </div>
  );
}