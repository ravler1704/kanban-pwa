import { useEffect, useState } from 'react';
import { setFolderColumnFill, setFolderColumnWidth, setFolderDoneMarks } from '../actions.js';
import {
  COLUMN_WIDTH_MAX, COLUMN_WIDTH_MIN, DEFAULT_COLUMN_WIDTH, folderColumnFill, folderColumnWidth, folderDoneMarks,
} from '../appearance.js';
import { SwitchRow } from './FolderFilter.jsx';
import Modal from './Modal.jsx';
import { useOpenSpace } from './Spaces.jsx';

/**
 * The board's own settings, as iOS switches; they apply at once. A board follows the board it is in (a
 * top one, the space's settings) until switched the other way.
 */
export default function BoardSettings({ folder, folders, onClose }) {
  const space = useOpenSpace();
  const parent = folders.find((f) => f.id === folder.parentId) ?? null;
  const fromAboveDone = parent ? folderDoneMarks(parent, folders, space.doneMarks) : space.doneMarks;
  const doneMarks = folderDoneMarks(folder, folders, space.doneMarks);
  const inheritedDone = typeof folder.doneMarks !== 'boolean';

  const fromAboveFill = parent ? folderColumnFill(parent, folders) : true;
  const columnFill = folderColumnFill(folder, folders);
  const inheritedFill = typeof folder.columnFill !== 'boolean';

  const fromAboveWidth = parent ? folderColumnWidth(parent, folders) : DEFAULT_COLUMN_WIDTH;
  const columnWidth = folderColumnWidth(folder, folders);
  const inheritedWidth = typeof folder.columnWidth !== 'number';
  const [widthDraft, setWidthDraft] = useState(String(columnWidth));
  useEffect(() => setWidthDraft(String(columnWidth)), [columnWidth]);

  function commitWidth(raw = widthDraft) {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) {
      setWidthDraft(String(columnWidth));
      return;
    }
    const clamped = Math.min(COLUMN_WIDTH_MAX, Math.max(COLUMN_WIDTH_MIN, n));
    setWidthDraft(String(clamped));
    const next = clamped === fromAboveWidth ? null : clamped;
    if (next !== folder.columnWidth) setFolderColumnWidth(folder.id, next);
  }

  return (
    <Modal title={`Настройки доски «${folder.name}»`} onClose={onClose} className="folder-picker board-settings" closeButton>
      <ul className="fp-list ff-group">
        <SwitchRow label="Колонки на всю ширину" on={columnFill}
          meta={inheritedFill
            ? (parent ? `Как у «${parent.name}»` : 'По умолчанию')
            : (columnFill ? 'Растягиваются' : 'Фиксированная ширина')}
          onChange={(on) => setFolderColumnFill(folder.id, on === fromAboveFill ? null : on)} />
        {!columnFill && (
          <li className="fp-row board-settings-width">
            <label className="field board-settings-width-field">
              <span className="field-label">Ширина колонки, px</span>
              <input type="number" className="manage-input" min={COLUMN_WIDTH_MIN} max={COLUMN_WIDTH_MAX} step={10}
                value={widthDraft}
                onChange={(e) => setWidthDraft(e.target.value)}
                onBlur={() => commitWidth()}
                onKeyDown={(e) => { if (e.key === 'Enter') { commitWidth(); e.currentTarget.blur(); } }} />
            </label>
            <span className="fp-meta board-settings-width-meta">
              {inheritedWidth
                ? (parent ? `Как у «${parent.name}» (${fromAboveWidth})` : `По умолчанию (${DEFAULT_COLUMN_WIDTH})`)
                : 'Своё значение на этой доске'}
              {' · '}{COLUMN_WIDTH_MIN}–{COLUMN_WIDTH_MAX}
            </span>
          </li>
        )}
        <SwitchRow label="Отметка «Выполнена» у карточек" on={doneMarks}
          meta={inheritedDone ? (parent ? `Как у «${parent.name}»` : 'Как у пространства') : 'Своя настройка доски'}
          onChange={(on) => setFolderDoneMarks(folder.id, on === fromAboveDone ? null : on)} />
      </ul>
      <div className="actions fp-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>Готово</button>
      </div>
    </Modal>
  );
}