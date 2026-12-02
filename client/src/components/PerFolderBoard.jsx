import Column from './Column.jsx';
import AddFirstColumn from './AddFirstColumn.jsx';
import { boardColumnsClass, boardColumnsStyle } from '../appearance.js';
import { resolveFolderColumns } from '../columnSets.js';
import { folderPathName } from '../folders.js';

/**
 * When several boards in view use different columns, each board is its own swimlane row
 * with that board's columns (no shared column-set filter).
 */
export default function PerFolderBoard({
  folderIds, cards, model, folders, tree, collapsed, cardById, baseColumnProps, editForFolder,
}) {
  const nameOf = (id) => {
    const f = tree.byId.get(id);
    return f ? folderPathName(f, folders) : id;
  };

  return (
    <main className="board-swimlanes">
      {folderIds.map((folderId) => {
        const laneCards = cards.filter((c) => c.folderId === folderId);
        const folder = tree.byId.get(folderId);
        const columns = folder
          ? resolveFolderColumns(folder, model, laneCards).columns
          : model.columnsOfFolder(folderId);
        const tracks = columns.map((c) => (collapsed.includes(c.id) ? 'var(--column-collapsed)' : 'var(--column-width)')).join(' ');
        const edit = editForFolder?.(folderId);
        const setId = edit?.setId ?? (folder ? resolveFolderColumns(folder, model, laneCards).setId : null);
        const layoutClass = folder ? boardColumnsClass(folder, folders) : '';
        const layoutStyle = folder ? boardColumnsStyle(folder, folders) : undefined;
        return (
          <section key={folderId} className="swimlane-row">
            <header className="swimlane-label" title={nameOf(folderId)}>
              <span className="swimlane-name">{nameOf(folderId)}</span>
              <span className="count">{laneCards.length} {laneCards.length === 1 ? 'карточка' : laneCards.length >= 2 && laneCards.length <= 4 ? 'карточки' : 'карточек'}</span>
            </header>
            <div className={`swimlane-cols board${columns.length === 0 ? ' board-empty' : ''}${layoutClass ? ` ${layoutClass}` : ''}`.trim()}
              style={columns.length ? { ...layoutStyle, '--tracks': tracks } : layoutStyle}>
              {!columns.length ? (
                setId && edit ? (
                  <AddFirstColumn setId={setId} className="board-add-column--lane" />
                ) : <p className="muted">На доске нет колонок.</p>
              ) : columns.map((col, colIndex) => (
                <Column
                  key={`${folderId}:${col.id}`}
                  {...baseColumnProps}
                  target={folderId}
                  single={false}
                  column={col}
                  prevColumn={columns[colIndex - 1]}
                  nextColumn={columns[colIndex + 1]}
                  edit={edit}
                  showHead
                  cardLabel={null}
                  collapsed={collapsed.includes(col.id)}
                  onToggleCollapsed={() => baseColumnProps.onToggleCollapsed(col.id)}
                  onCollapseOthers={() => baseColumnProps.onCollapseOthers(col, columns)}
                  onNewCard={() => baseColumnProps.onNewCard(col, folderId)}
                  cards={laneCards.filter((c) => c.columnId === col.id)}
                  cardById={cardById}
                />
              ))}
            </div>
          </section>
        );
      })}
      {folderIds.length === 0 && <p className="empty">Нет досок для отображения.</p>}
    </main>
  );
}