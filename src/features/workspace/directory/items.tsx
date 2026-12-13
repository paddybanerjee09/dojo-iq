import {
  ArrowDown, ArrowUp, Check, Ellipsis, FilePenLine, FileVideo, Folder, FolderInput,
  FolderOpen, Info, Trash2, X,
} from "lucide-react";
import { useId, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { duration, formatDate, localDate } from "../dates";
import { folderPath, type VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import { count, Thumbnail, type Action } from "./dialogs";
import { columns, contents, isFolder, type Item, type Order, type SortKey } from "./library";
import { rename } from "./operations";
import styles from "./directory.module.css";

function ItemMenu({ item, open, edit, manage }: {
  item: Item; open: () => void; edit: () => void; manage: (action: Action) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const selection = isFolder(item) ? item : [item];

  return (
    <>
      <button className="ws-icon" ref={trigger} popoverTarget={id} aria-label={`Actions for ${item.name}`}
        title="More actions"><Ellipsis size={20} /></button>
      <div id={id} popover="auto" className={styles.menu}
        onBeforeToggle={(event) => {
          if (event.newState !== "open") return;
          const rect = trigger.current!.getBoundingClientRect();
          const upward = rect.bottom + 200 > innerHeight && rect.top > innerHeight / 2;
          Object.assign(event.currentTarget.style, {
            left: Math.max(8, rect.right - 184) + "px",
            top: upward ? "auto" : rect.bottom + "px",
            bottom: upward ? innerHeight - rect.top + "px" : "auto",
            maxHeight: Math.max(0, (upward ? rect.top : innerHeight - rect.bottom) - 8) + "px",
          });
        }}
        onClickCapture={(event) => {
          event.currentTarget.hidePopover();
          trigger.current?.focus({ preventScroll: true });
        }}>
        <button onClick={open}>{isFolder(item) ? <><FolderOpen /> Open folder</> : <><Info /> Video details</>}</button>
        <button onClick={edit}><FilePenLine /> Rename</button>
        <button onClick={() => manage({ type: "move", selection })}><FolderInput /> Move</button>
        <button onClick={() => manage({ type: "delete", selection })}><Trash2 /> Delete</button>
      </div>
    </>
  );
}

function RenameForm({ item, close }: { item: Item; close: () => void }) {
  const { data, update } = useWorkspace();
  const [error, setError] = useState("");
  return (
    <form className={styles.rename} onKeyDown={(event) => {
      if (event.key === "Escape") close();
    }} onSubmit={async (event) => {
      event.preventDefault();
      const name = String(new FormData(event.currentTarget).get("name")).trim();
      try {
        if (name !== item.name && !await update(rename(data, item, name), `Renamed to “${name}”`, true)) return;
        close();
      } catch (reason) {
        setError((reason as Error).message);
      }
    }}>
      <input className="ws-field" name="name" aria-label="New name" defaultValue={item.name}
        maxLength={100} autoFocus onFocus={(event) => event.currentTarget.select()} required />
      <button className="ws-icon" aria-label="Save name" title="Save name"><Check size={18} /></button>
      <button type="button" className="ws-icon" aria-label="Cancel rename" title="Cancel rename" onClick={close}><X size={18} /></button>
      {error && <span className={styles.error} role="alert">{error}</span>}
    </form>
  );
}

function navigate(event: KeyboardEvent, edit: () => void, remove: () => void) {
  const target = event.currentTarget as HTMLElement;
  if (event.key === "F2") return edit();
  if (event.key === "Delete") return remove();
  if (!event.key.startsWith("Arrow")) return;
  event.preventDefault();
  const entries = Array.from(target.closest("[data-items]")!.querySelectorAll<HTMLElement>("[data-item]"));
  const index = entries.indexOf(target);
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    entries[index + (event.key === "ArrowLeft" ? -1 : 1)]?.focus();
    return;
  }
  // Folder and video rows can have different column counts.
  const origin = target.getBoundingClientRect();
  const direction = event.key === "ArrowUp" ? -1 : 1;
  const rows = entries.map((entry) => ({ entry, rect: entry.getBoundingClientRect() }));
  const adjacent = rows.filter(({ rect }) => direction * (rect.top - origin.top) > 1);
  const distance = (rect: DOMRect) => Math.abs(rect.left + rect.width / 2 - origin.left - origin.width / 2);
  adjacent.sort((a, b) => direction * (a.rect.top - b.rect.top) || distance(a.rect) - distance(b.rect));
  adjacent[0]?.entry.focus();
}

export function Items({ items, list, order, sort, showPaths, selected, toggle, manage, open, drag, drop }: {
  items: Item[];
  list: boolean;
  order: Order;
  sort: (key: SortKey) => void;
  showPaths: boolean;
  selected: VideoRecord[];
  toggle: (id: string) => void;
  manage: (action: Action) => void;
  open: (item: Item) => void;
  drag: (event: DragEvent, item: Item) => void;
  drop: (id: string) => React.HTMLAttributes<HTMLElement>;
}) {
  const { data } = useWorkspace();
  const prefs = data.preferences;
  const [editing, setEditing] = useState<string | null>(null);
  const focusAfterRename = useRef<string | null>(null);

  function renderItem(item: Item) {
    const folder = isFolder(item);
    const checked = !folder && selected.includes(item);
    const editingName = editing === item.id;
    const path = showPaths && folderPath(data.folders, folder ? item.parentId : item.folderId);
    const edit = () => setEditing(item.id);
    const common = {
      "data-selected": checked,
      "data-folder": folder,
      draggable: !editingName,
      onDragStart: (event: DragEvent) => drag(event, item),
      onContextMenu(event: MouseEvent) {
        if (editingName) return;
        event.preventDefault();
        const trigger = event.currentTarget.querySelector<HTMLButtonElement>("button[popovertarget]");
        trigger?.focus();
        trigger?.click();
      },
      ...(folder ? drop(item.id) : {}),
    };
    const menu = !editingName && <ItemMenu item={item} open={() => open(item)} edit={edit} manage={manage} />;
    const checkbox = !folder && !editingName && (
      <label className={styles.check}>
        <input type="checkbox" checked={checked} onChange={() => toggle(item.id)}
          aria-label={`Select ${item.name}`} />
      </label>
    );
    const detail = folder
      ? count(contents(data, item.id).videos.length, "video")
      : formatDate(item.trainingDate, prefs);
    const name = editingName ? <RenameForm item={item} close={() => {
      focusAfterRename.current = item.id;
      setEditing(null);
    }} /> : (
      <button data-item className={styles.open} title={item.name}
        ref={(button) => {
          if (button && focusAfterRename.current === item.id) {
            button.focus();
            focusAfterRename.current = null;
          }
        }}
        aria-label={folder ? `Open ${item.name}, ${detail}` : `${item.name}, ${detail}, ${duration(item.duration)}`}
        onClick={() => open(item)}
        onKeyDown={(event) => navigate(event, edit, () => manage({ type: "delete", selection: folder ? item : [item] }))}>
        {folder ? <Folder className={styles.folder} size={list ? 21 : 32} />
          : list ? <FileVideo size={21} /> : <Thumbnail video={item} />}
        <span className={styles.label}>
          <strong>{item.name}</strong>
          <span className={styles.secondary}>{detail}</span>
          {path && <span className={styles.path} title={path}>{path}</span>}
        </span>
      </button>
    );

    if (!list) return (
      <div key={item.id} {...common} className={styles.tile}>
        {checkbox}
        {name}
        {menu}
      </div>
    );
    return (
      <tr key={item.id} {...common}>
        <td>{checkbox}</td>
        <td colSpan={editingName ? 7 : 1}>{name}</td>
        {!editingName && <>
          <td data-column="trainingDate">{!folder && detail}</td>
          <td data-column="duration">{!folder && duration(item.duration)}</td>
          <td data-column="martialArt">{!folder && item.martialArt}</td>
          <td data-column="trainingType">{!folder && item.trainingType}</td>
          <td data-column="submittedAt">{!folder && formatDate(localDate(item.submittedAt, prefs.timezone), prefs)}</td>
          <td>{menu}</td>
        </>}
      </tr>
    );
  }

  if (!list) return <div className={styles.grid} data-items>{items.map(renderItem)}</div>;
  return (
    <table className={styles.list} aria-label="Directory contents">
      <thead>
        <tr>
          <th aria-label="Select" />
          {(Object.keys(columns) as SortKey[]).map((key) => (
            <th key={key} scope="col" data-column={key}
              aria-sort={order.key === key ? order.descending ? "descending" : "ascending" : undefined}>
              <button onClick={() => sort(key)}>{columns[key]}
                {order.key === key && (order.descending ? <ArrowDown size={14} /> : <ArrowUp size={14} />)}
              </button>
            </th>
          ))}
          <th aria-label="Actions" />
        </tr>
      </thead>
      <tbody data-items>{items.map(renderItem)}</tbody>
    </table>
  );
}
