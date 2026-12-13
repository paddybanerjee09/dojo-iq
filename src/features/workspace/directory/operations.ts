import { validDate } from "../dates.ts";
import type { Folder, VideoRecord } from "../model";
import { isFolder, subtree, type Item, type Library, type Parent } from "./library.ts";

export type Selection = Folder | VideoRecord[];
export type Metadata = Pick<VideoRecord,
  "name" | "trainingDate" | "trainingTime" | "martialArt" | "trainingType" | "notes" | "tags"
>;

function validatedName(value: string) {
  const name = value.trim();
  if (!name || name.length > 100 || name.endsWith(".") || /[\\/:*?"<>|]/.test(name)
    || Array.from(name).some((char) => char.charCodeAt(0) < 32)) {
    throw new Error("Enter a name of 1–100 characters without path symbols or a trailing period.");
  }
  return name;
}

function placeFolder(folders: Folder[], folder: Folder) {
  const { id, parentId } = folder;
  if (parentId !== null && subtree(folders, id).has(parentId)) {
    throw new Error("A folder can’t move into itself or a subfolder.");
  }
  const name = validatedName(folder.name);
  const duplicate = folders.some((item) => item.id !== id && item.parentId === parentId
    && item.name.toLowerCase() === name.toLowerCase());
  if (duplicate) throw new Error("This folder already exists here. Choose a different name.");
  return { ...folder, name };
}

function requireParent(folders: Folder[], id: Parent) {
  if (id !== null && !folders.some((folder) => folder.id === id)) {
    throw new Error("The destination no longer exists. Choose another folder.");
  }
}

export function createFolder({ folders }: Library, folder: Folder) {
  requireParent(folders, folder.parentId);
  if (folders.some((item) => item.id === folder.id)) throw new Error("Folder ID already exists.");
  return { folders: [...folders, placeFolder(folders, folder)] };
}

export function rename({ folders, videos }: Library, item: Item, value: string) {
  const name = validatedName(value);
  if (isFolder(item)) {
    return { folders: folders.map((f) => f.id === item.id ? placeFolder(folders, { ...f, name }) : f) };
  }
  return { videos: videos.map((v) => v.id === item.id ? { ...v, name } : v) };
}

export function move({ folders, videos }: Library, selection: Selection, destination: Parent) {
  requireParent(folders, destination);
  if (!Array.isArray(selection)) {
    return { folders: folders.map((f) => f.id === selection.id
      ? placeFolder(folders, { ...f, parentId: destination }) : f) };
  }
  const ids = new Set(selection.map((v) => v.id));
  return { videos: videos.map((v) => ids.has(v.id) ? { ...v, folderId: destination } : v) };
}

export function remove({ videos, folders }: Library, selection: Selection) {
  if (Array.isArray(selection)) {
    const ids = new Set(selection.map((v) => v.id));
    return { videos: videos.filter((v) => !ids.has(v.id)) };
  }
  const ids = subtree(folders, selection.id);
  return {
    folders: folders.filter((f) => !ids.has(f.id)),
    videos: videos.filter((v) => v.folderId === null || !ids.has(v.folderId)),
  };
}

export function validateDetails(input: Metadata, today: string, existingDate?: string): Metadata {
  const { trainingDate, trainingTime } = input;
  const name = validatedName(input.name);
  const martialArt = input.martialArt.trim();
  const trainingType = input.trainingType.trim();
  // A timezone change can put an existing civil date ahead of local today.
  if (!validDate(trainingDate) || trainingDate < "1900-01-01" ||
    (trainingDate > today && trainingDate !== existingDate)) {
    throw new Error("Enter a training date from January 1, 1900 through today.");
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(trainingTime)) {
    throw new Error("Enter a valid training time.");
  }
  if (!martialArt || !trainingType) throw new Error("Enter both a martial art and training type.");
  const tags = [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))];
  return { name, trainingDate, trainingTime, martialArt, trainingType, tags, notes: input.notes.trim() };
}

export function editVideo({ videos }: Library, id: string, input: Metadata, today: string) {
  const original = videos.find((video) => video.id === id);
  if (!original) throw new Error("This video no longer exists.");
  const fields = validateDetails(input, today, original.trainingDate);
  return { videos: videos.map((v) => v.id === id ? { ...v, ...fields } : v) };
}
