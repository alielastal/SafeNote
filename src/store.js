// Simple local storage-based note store
const STORAGE_KEY = 'safenote_notes';
const SETTINGS_KEY = 'safenote_settings';

export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

export function loadNotes() {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch {
        return [];
    }
}

export function saveNotes(notes) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

export function createNote({ title, content, timerMinutes, passwordProtect, oneTimeView, blockScreenshots }) {
    const notes = loadNotes();
    const note = {
        id: generateId(),
        title: title || 'Untitled Note',
        content: content || '',
        createdAt: Date.now(),
        expiresAt: Date.now() + (timerMinutes * 60 * 1000),
        timerMinutes,
        passwordProtect: !!passwordProtect,
        oneTimeView: !!oneTimeView,
        blockScreenshots: !!blockScreenshots,
        destroyed: false,
        viewed: false,
    };
    notes.unshift(note);
    saveNotes(notes);
    return note;
}

export function getNote(id) {
    const notes = loadNotes();
    return notes.find(n => n.id === id) || null;
}

export function destroyNote(id) {
    const notes = loadNotes();
    const note = notes.find(n => n.id === id);
    if (note) {
        note.destroyed = true;
        note.content = '';
        note.destroyedAt = Date.now();
        saveNotes(notes);
    }
}

export function markViewed(id) {
    const notes = loadNotes();
    const note = notes.find(n => n.id === id);
    if (note) {
        note.viewed = true;
        saveNotes(notes);
    }
}

export function deleteNote(id) {
    let notes = loadNotes();
    notes = notes.filter(n => n.id !== id);
    saveNotes(notes);
}

export function deleteAllNotes() {
    saveNotes([]);
}

export function checkExpiredNotes() {
    const notes = loadNotes();
    let changed = false;
    const now = Date.now();
    for (const note of notes) {
        if (!note.destroyed && now >= note.expiresAt) {
            note.destroyed = true;
            note.content = '';
            note.destroyedAt = now;
            changed = true;
        }
    }
    if (changed) saveNotes(notes);
    return notes;
}

// Returns time remaining info
export function getTimeRemaining(expiresAt) {
    const diff = expiresAt - Date.now();
    if (diff <= 0) return { expired: true, text: 'Expired', hours: 0, minutes: 0, seconds: 0, fraction: 0 };

    const totalSeconds = Math.floor(diff / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    let text;
    if (hours > 0) {
        text = `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
        text = `${minutes}m ${seconds}s`;
    } else {
        text = `${seconds}s`;
    }

    return { expired: false, text, hours, minutes, seconds, totalSeconds };
}

// Get urgency level for badge color
export function getUrgency(expiresAt, timerMinutes) {
    const diff = expiresAt - Date.now();
    if (diff <= 0) return 'expired';
    const totalMs = timerMinutes * 60 * 1000;
    const fraction = diff / totalMs;
    if (fraction < 0.15) return 'critical';  // < 15% time left
    if (fraction < 0.4) return 'warning';    // < 40% time left
    return 'safe';
}

// Settings
export function loadSettings() {
    try {
        const data = localStorage.getItem(SETTINGS_KEY);
        return data ? JSON.parse(data) : getDefaultSettings();
    } catch {
        return getDefaultSettings();
    }
}

export function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getDefaultSettings() {
    return {
        appLock: true,
        defaultTimer: 60,
        blockScreenshots: true,
        userName: 'User',
        userHandle: '@user',
    };
}
