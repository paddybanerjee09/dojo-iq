"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import {
  ArrowDown, ArrowUp, ChevronRight, FolderInput, FolderPlus, Grid2X2, List,
  Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import { ancestors, folderPath, type UserPreferences } from "../model";
import { useWorkspace } from "../provider";
import { count, Inspector, ManagementDialog, type Action } from "./dialogs";
import { UploadButton } from "./upload-button";
import { Items } from "./items";
import {
  browse, columns, durations, emptyFilters, isFolder,
  type Filters, type Item, type Order, type Parent, type SortKey,
} from "./library";
import { move, type Selection } from "./operations";
import styles from "./directory.module.css";

function FilterPanel({ filters, change }: { filters: Filters; change: (filters: Filters) => void }) {
  const { data: { videos, preferences } } = useWorkspace();
  const { martialArt, trainingType } = preferences;
  return (
    <div className={`${styles.filters} ws-enter`} id="filters">
      {(["martialArt", "trainingType"] as const).map((key) => (
        <label key={key}>{key === "martialArt" ? "Martial art" : "Training type"}
          <select className="ws-field" value={filters[key]} onChange={(e) => change({ ...filters, [key]: e.target.value })}>
            <option value="">All</option>
            {[...new Set([preferences[key], ...videos.map((video) => video[key])])].filter(Boolean)
              .sort().map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
      ))}
      <label>Training from
        <input className="ws-field" type="date" value={filters.from} max={filters.to}
          onChange={(e) => change({ ...filters, from: e.target.value })} />
      </label>
      <label>Training through
        <input className="ws-field" type="date" value={filters.to} min={filters.from}
          onChange={(e) => change({ ...filters, to: e.target.value })} />
      </label>
      <label>Duration
        <select className="ws-field" value={filters.duration}
          onChange={(e) => change({ ...filters, duration: e.target.value as Filters["duration"] })}>
          <option value="">Any length</option>
          {Object.keys(durations).map((label) => <option key={label}>{label}</option>)}
        </select>
      </label>
      <div className={styles.filterActions}>
        {(martialArt || trainingType) && <button className="ws-btn" onClick={() => change({ ...filters, martialArt, trainingType })}>
          Use training preferences
        </button>}
        <button className="ws-btn" onClick={() => change(emptyFilters)}>Clear filters</button>
        {filters.to && filters.to < filters.from && <p className={styles.error} role="alert">End date must be on or after the start date.</p>}
      </div>
    </div>
  );
}

function href(parent: Parent, video?: string) {
  const query = new URLSearchParams();
  if (parent || video) query.set("folder", parent || "");
  if (video) query.set("video", video);
  return "/app/directory" + (query.size ? "?" + query : "");
}

export function Directory() {
  const { data, update, notify } = useWorkspace();
  const params = useSearchParams();
  const inspected = data.videos.find((video) => video.id === params.get("video"));
  const requested = params.get("folder") ?? inspected?.folderId;
  const parent = data.folders.find((folder) => folder.id === requested)?.id ?? null;
  const path = ancestors(data.folders, parent);
  const [view, setView] = useState<UserPreferences["directoryView"]>(data.preferences.directoryView);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [order, setOrder] = useState<Order>({ key: "name", descending: false });
  const [selectedIds, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const [dragging, setDragging] = useState<Selection | null>(null);
  const [target, setTarget] = useState<Parent | undefined>();
  const preview = useRef<HTMLDivElement>(null);

  const activeFilters = Object.values(filters).filter(Boolean).length;
  const result = browse(data, parent, search, filters, order);
  const items = [...result.folders, ...result.videos];
  const selected = result.videos.filter((video) => selectedIds.includes(video.id));
  const currentName = path.at(-1)?.name ?? "Directory";
  const isEmpty = !data.videos.length && !data.folders.length;

  function clearSearch() {
    setSearch("");
    setFilters(emptyFilters);
    setSelected([]);
  }

  function showFolder(id: Parent) {
    clearSearch();
    setShowFilters(false);
    window.history.pushState(null, "", href(id));
    document.getElementById("workspace")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function open(item: Item) {
    if (isFolder(item)) showFolder(item.id);
    else window.history.replaceState(null, "", href(parent, item.id));
  }

  function sort(key: SortKey) {
    setOrder({ key, descending: order.key === key ? !order.descending : ["trainingDate", "submittedAt"].includes(key) });
  }

  function drag(event: DragEvent, item: Item) {
    const selection = isFolder(item) ? item : selected.includes(item) ? selected : [item];
    const name = Array.isArray(selection) && selection.length > 1 ? count(selection.length, "video") : item.name;
    preview.current!.textContent = name;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", name);
    event.dataTransfer.setDragImage(preview.current!, 10, 10);
    setDragging(selection);
  }

  function endDrag() {
    setDragging(null);
    setTarget(undefined);
  }

  function drop(id: Parent) {
    return {
      "data-drop": id === target,
      onDragOver(event: DragEvent) {
        if (!dragging) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setTarget(id);
      },
      onDragLeave(event: DragEvent) {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setTarget(undefined);
      },
      async onDrop(event: DragEvent) {
        event.preventDefault();
        if (!dragging) return;
        endDrag();
        try {
          const duplicate = Array.isArray(dragging)
            ? dragging.every((video) => video.folderId === id) : dragging.parentId === id;
          if (duplicate) return notify("Already in this folder");
          if (!await update(move(data, dragging, id), `Moved to ${folderPath(data.folders, id)}`, true)) return;
          setSelected([]);
        } catch (reason) {
          notify((reason as Error).message);
        }
      },
    };
  }

  return (
    <div className={styles.directory} onDragEnd={endDrag}>
      <div className={styles.top}>
        <h1 className="ws-title">{currentName}</h1>
        <div className={styles.actions}>
          <button className="ws-btn" onClick={() => setAction({ type: "new", parent })}>
            <FolderPlus size={19} /> New Folder
          </button>
          <UploadButton parent={parent} onUploaded={clearSearch} />
        </div>
      </div>
      {path.length > 0 && (
        <nav className={styles.pathbar} aria-label="Breadcrumb">
          {[{ id: null, name: "Directory" }, ...path].map(({ id, name }) => (
            <span key={id ?? "root"}>
              {id !== null && <ChevronRight size={16} />}
              <button {...drop(id)} aria-current={id === parent ? "page" : undefined}
                title={name} onClick={() => showFolder(id)}>{name}</button>
            </span>
          ))}
        </nav>
      )}
      {((params.has("video") && !inspected) || (requested && !parent)) &&
        <p role="alert" className={styles.error}>This item is no longer in the Directory.</p>}
      <div className={styles.tools}>
        <label className={styles.search}>
          <Search size={18} />
          <input type="search" className="ws-field" placeholder="Search all folders and videos"
            aria-label="Search Directory" value={search} onChange={(e) => { setSearch(e.target.value); setSelected([]); }} />
        </label>
        <button className="ws-btn" aria-expanded={showFilters} aria-controls="filters" onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal size={17} /> Filters{activeFilters > 0 && ` (${activeFilters})`}
        </button>
        <div className={styles.sort}>
          <select className="ws-field" aria-label="Sort by" value={order.key} onChange={(e) => sort(e.target.value as SortKey)}>
            {(Object.keys(columns) as SortKey[]).map((key) => <option key={key} value={key}>{columns[key]}</option>)}
          </select>
          <button className="ws-icon" title="Reverse order" aria-label={order.descending ? "Sort ascending" : "Sort descending"}
            onClick={() => sort(order.key)}>
            {order.descending ? <ArrowDown size={18} /> : <ArrowUp size={18} />}
          </button>
        </div>
        <div className={styles.views}>
          <button className="ws-icon" title="Grid view" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")}>
            <Grid2X2 size={19} />
          </button>
          <button className="ws-icon" title="List view" aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")}>
            <List size={20} />
          </button>
        </div>
      </div>
      {showFilters && <FilterPanel filters={filters} change={(value) => { setFilters(value); setSelected([]); }} />}
      <div className={styles.summary}>
        {result.videos.length > 0 && (
          <label className={styles.check} title="Select all videos">
            <input type="checkbox" aria-label="Select all videos" checked={selected.length === result.videos.length}
              ref={(input) => { if (input) input.indeterminate = selected.length > 0 && selected.length < result.videos.length; }}
              onChange={(e) => setSelected(e.target.checked ? result.videos.map((video) => video.id) : [])} />
          </label>
        )}
        <span role="status">
          {selected.length ? `${selected.length} selected` :
            `${result.global ? "All locations · " : ""}${count(result.folders.length, "folder")} · ${count(result.videos.length, "video")}`}
        </span>
        {selected.length > 0 ? (
          <div className={`${styles.actions} ws-enter`}>
            <button className="ws-btn" onClick={() => setAction({ type: "move", selection: selected })}><FolderInput size={17} />Move</button>
            <button className="ws-btn" onClick={() => setAction({ type: "delete", selection: selected })}><Trash2 size={17} />Delete</button>
            <button className="ws-icon" aria-label="Clear selection" title="Clear selection" onClick={() => setSelected([])}><X size={18} /></button>
          </div>
        ) : result.global && <button className="ws-btn" onClick={clearSearch}><X size={16} /> Clear results</button>}
      </div>
      <div key={`${view}-${parent}`} className="ws-enter">
        {items.length ? (
          <Items items={items} list={view === "list"} order={order} sort={sort} showPaths={result.global}
            selected={selected} toggle={(id) => setSelected(selectedIds.includes(id)
              ? selectedIds.filter((entry) => entry !== id) : [...selectedIds, id])}
            manage={setAction} open={open} drag={drag} drop={drop} />
        ) : (
          <div className={styles.empty}>
            <h2 className="ws-heading">{result.global ? "No matches" : isEmpty ? "No training videos" : "This folder is empty"}</h2>
            <p className="ws-muted">{result.global ? "Try a different search or clear the filters."
              : isEmpty ? "Upload a training video or create a folder to get started."
                : "Upload a video here or move one from another folder."}</p>
          </div>
        )}
      </div>
      <div ref={preview} className={styles.preview} aria-hidden="true" />
      {action && <ManagementDialog action={action} close={() => setAction(null)}
        done={() => {
          if (action.type === "new") clearSearch();
          setAction(null);
          setSelected([]);
        }} />}
      {inspected && <Inspector key={inspected.id} video={inspected} close={() => window.history.replaceState(null, "", href(parent))}
        locate={() => showFolder(inspected.folderId)} />}
    </div>
  );
}
