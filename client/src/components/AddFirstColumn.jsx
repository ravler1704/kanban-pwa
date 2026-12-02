import { useState } from 'react';
import { createColumn } from '../actions.js';
import { PlusIcon } from './FolderBar.jsx';

/**
 * One field on an empty board, the same shape as adding a card: type a name, press +.
 * Several columns at once stay in the board menu («Колонки…»).
 */
export default function AddFirstColumn({ setId, className = '' }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const value = name.trim();

  async function submit(e) {
    e.preventDefault();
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
    <form className={`column board-add-column ${className}`.trim()} onSubmit={submit}>
      <div className="add-card">
        <input
          value={name}
          maxLength={100}
          placeholder="+ Новая колонка"
          aria-label="Новая колонка"
          onChange={(e) => setName(e.target.value)}
          autoFocus
          disabled={busy}
        />
        <button
          type="submit"
          className={`btn btn-small btn-icon-only add-card-btn${value ? ' btn-primary' : ''}`}
          disabled={busy}
          title="Добавить колонку"
          aria-label="Добавить колонку"
        >
          <PlusIcon />
        </button>
      </div>
    </form>
  );
}
