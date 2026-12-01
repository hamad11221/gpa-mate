// js/data/storage.js — Data layer
// Keeps everything on the phone (localStorage + JSON) so the app works offline.

import { Semester } from '../logic/models.js';

const PREFIX = 'gpamate.';
const memory = new Map(); // fallback when localStorage is blocked

export const StorageService = {
  read(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return memory.has(key) ? memory.get(key) : fallback;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      memory.set(key, value);
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      memory.delete(key);
    }
  },
};

export const SemesterRepository = {
  all() {
    return StorageService.read('semesters', []).map(Semester.from);
  },
  saveAll(list) {
    StorageService.write('semesters', list.map((s) => ({ id: s.id, name: s.name, savedAt: s.savedAt, courses: s.courses })));
  },
  upsert(semester) {
    const list = this.all();
    const i = list.findIndex((s) => s.id === semester.id);
    if (i >= 0) list[i] = semester;
    else list.push(semester);
    this.saveAll(list);
  },
  remove(id) {
    const list = this.all();
    const i = list.findIndex((s) => s.id === id);
    if (i < 0) return null;
    const [removed] = list.splice(i, 1);
    this.saveAll(list);
    return { removed, index: i };
  },
  restore(semester, index) {
    const list = this.all();
    list.splice(index, 0, semester);
    this.saveAll(list);
  },
};

export const SettingsRepository = {
  defaults: { scale: 5, prevCgpa: 0, prevCredits: 0 },
  get() {
    return { ...this.defaults, ...StorageService.read('settings', {}) };
  },
  save(settings) {
    StorageService.write('settings', settings);
  },
};

export const DraftRepository = {
  get(key) {
    return StorageService.read('draft.' + key, null);
  },
  save(key, value) {
    StorageService.write('draft.' + key, value);
  },
  clear(key) {
    StorageService.remove('draft.' + key);
  },
};

export function resetAll() {
  for (const k of ['semesters', 'settings', 'draft.calc', 'draft.balance']) StorageService.remove(k);
}
