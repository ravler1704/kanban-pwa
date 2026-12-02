import { setFolderColumnFill, setFolderDoneMarks } from '../actions.js';
import { folderColumnFill, folderDoneMarks } from '../appearance.js';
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

  return (
    <Modal title={`Настройки доски «${folder.name}»`} onClose={onClose} className="folder-picker board-settings" closeButton>
      <ul className="fp-list ff-group">
        <SwitchRow label="Колонки на всю ширину" on={columnFill}
          meta={inheritedFill
            ? (parent ? `Как у «${parent.name}»` : 'По умолчанию')
            : (columnFill ? 'Растягиваются' : 'Фиксированная ширина')}
          onChange={(on) => setFolderColumnFill(folder.id, on === fromAboveFill ? null : on)} />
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