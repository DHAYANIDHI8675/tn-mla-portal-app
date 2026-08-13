import { useCallback, useState } from 'react';

const ENTRIES_KEY = 'tnmla_entries';

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(ENTRIES_KEY)) || {};
  } catch {
    return {};
  }
}

function saveEntries(obj) {
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(obj));
}

function isBlank(entry) {
  if (!entry) return true;
  const hasPeople = Array.isArray(entry.importantPeople) && entry.importantPeople.length > 0;
  return !entry.qualification && !entry.email && !entry.phone && !entry.notes && !hasPeople;
}

/**
 * Administrator-only browser notes about a constituency (qualification,
 * contact info, and free text). The UI and route are protected by the verified
 * admin session; the note payload itself remains local to that admin browser.
 */
export function useNotes() {
  const [entries, setEntries] = useState(loadEntries);

  const getEntry = useCallback((constituencyId) => entries[constituencyId] || null, [entries]);

  const setEntry = useCallback((constituencyId, patch) => {
    setEntries((prev) => {
      const merged = { ...(prev[constituencyId] || {}), ...patch, updatedAt: new Date().toISOString() };
      const next = { ...prev };
      if (isBlank(merged)) {
        delete next[constituencyId];
      } else {
        next[constituencyId] = merged;
      }
      saveEntries(next);
      return next;
    });
  }, []);

  const deleteEntry = useCallback((constituencyId) => {
    setEntries((prev) => {
      const next = { ...prev };
      delete next[constituencyId];
      saveEntries(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    saveEntries({});
    setEntries({});
  }, []);

  const importEntries = useCallback((obj) => {
    saveEntries(obj);
    setEntries(obj);
  }, []);

  return { entries, getEntry, setEntry, deleteEntry, clearAll, importEntries };
}
