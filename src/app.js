import { icon } from './icons.js';
import {
    loadNotes, createNote, getNote, destroyNote, deleteAllNotes,
    checkExpiredNotes, getTimeRemaining, getUrgency, loadSettings, saveSettings
} from './store.js';

// ===== STATE =====
let currentScreen = 'splash';
let currentNoteId = null;
let currentFilter = 'all';
let searchQuery = '';
let timerIntervals = [];

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    render();
    // Splash screen for 2.5 seconds
    setTimeout(() => navigateTo('home'), 2500);
    // Check expired notes every 5 seconds
    setInterval(() => {
        checkExpiredNotes();
        if (currentScreen === 'home') renderNotesList();
        if (currentScreen === 'detail') renderDetailTimer();
    }, 5000);
});

// ===== NAVIGATION =====
function navigateTo(screen, noteId = null) {
    const prev = currentScreen;
    currentScreen = screen;
    currentNoteId = noteId;
    render();
}

// ===== MAIN RENDER =====
function render() {
    const app = document.getElementById('app');
    app.innerHTML = `
        ${renderSplash()}
        ${renderHome()}
        ${renderCreate()}
        ${renderDetail()}
        ${renderSettings()}
        <div class="toast" id="toast"></div>
        <div class="dialog-overlay" id="dialog"></div>
    `;
    initScreenTransitions();
    bindEvents();
}

function initScreenTransitions() {
    const screens = document.querySelectorAll('.screen');
    screens.forEach(s => {
        if (s.id === currentScreen) {
            s.classList.add('active');
        }
    });
}

// ===== SPLASH SCREEN =====
function renderSplash() {
    return `
    <div class="screen" id="splash">
        <div class="bg-glow-1"></div>
        <div class="bg-glow-2"></div>
        <div style="position:relative;z-index:10;display:flex;flex-direction:column;align-items:center;">
            <div class="splash-icon">
                <span class="icon icon-xl" style="color:white;">${icon('flame', 'icon-xl').replace('class="icon ', 'class="').replace('">', '" style="width:48px;height:48px;">')}</span>
            </div>
            <h1 class="splash-title">SafeNote</h1>
            <p class="splash-subtitle">Write. Share. Vanish.</p>
        </div>
        <div class="splash-loader">
            <div class="dot"></div>
            <div class="dot"></div>
            <div class="dot"></div>
        </div>
    </div>`;
}

// ===== HOME SCREEN =====
function renderHome() {
    const notes = checkExpiredNotes();
    const filtered = filterNotes(notes);

    return `
    <div class="screen" id="home">
        <!-- Header -->
        <div class="app-header">
            <div class="header-logo">
                <div class="header-logo-icon">
                    <span style="color:white;display:flex;width:18px;height:18px;">${getFlameSmall()}</span>
                </div>
                <span class="header-logo-text">SafeNote</span>
            </div>
            <button class="icon-btn glass-panel" id="toggleSearch">
                ${icon('search')}
            </button>
        </div>

        <!-- Search -->
        <div class="search-bar" id="searchBar" style="display:none;">
            <input type="text" class="glass-input" placeholder="Search notes..."
                   id="searchInput" value="${searchQuery}"
                   style="border-radius:12px;padding:10px 16px;font-size:14px;width:100%;">
        </div>

        <!-- Filters -->
        <div class="filters">
            <button class="filter-btn ${currentFilter === 'all' ? 'active' : ''}" data-filter="all">All Notes</button>
            <button class="filter-btn ${currentFilter === 'active' ? 'active' : ''}" data-filter="active">Active</button>
            <button class="filter-btn ${currentFilter === 'expired' ? 'active' : ''}" data-filter="expired">Expired</button>
        </div>

        <!-- Notes List -->
        <div class="notes-list" id="notesList">
            ${filtered.length === 0 ? renderEmptyState() : filtered.map(n => renderNoteCard(n)).join('')}
        </div>

        <!-- FAB -->
        <button class="fab" id="fabCreate">
            ${icon('plus', 'icon-lg')}
        </button>

        ${renderBottomNav('notes')}
    </div>`;
}

function renderEmptyState() {
    return `
    <div class="empty-state">
        ${icon('inbox', 'icon-xl')}
        <p>No notes yet</p>
        <p style="font-size:12px;color:var(--gray-600);margin-top:4px;">Tap + to create a secure note</p>
    </div>`;
}

function renderNoteCard(note) {
    if (note.destroyed) {
        return `
        <div class="note-card glass-card destroyed" data-note-id="${note.id}">
            <div class="note-card-header">
                <h3 class="note-card-title">${escapeHtml(note.title)}</h3>
                <span class="badge badge-gray">Destroyed</span>
            </div>
            <div class="destroyed-text">
                ${icon('wind', 'icon-sm')}
                Vanished into thin air
            </div>
        </div>`;
    }

    const urgency = getUrgency(note.expiresAt, note.timerMinutes);
    const time = getTimeRemaining(note.expiresAt);
    const badgeClass = urgency === 'critical' ? 'badge-red' : urgency === 'warning' ? 'badge-amber' : 'badge-green';
    const badgeIcon = urgency === 'critical' ? icon('alertCircle', 'icon-sm') : icon('clock', 'icon-sm');

    return `
    <div class="note-card glass-card" data-note-id="${note.id}" style="cursor:pointer;">
        <div class="note-card-header">
            <h3 class="note-card-title">${escapeHtml(note.title)}</h3>
            <span class="badge ${badgeClass}">
                ${badgeIcon}
                ${urgency === 'critical' ? time.text + '!' : time.text}
            </span>
        </div>
        ${note.passwordProtect ? `
            <div class="note-card-blur" style="width:75%;"></div>
            <div class="note-card-blur" style="width:50%;"></div>
            <span class="lock-icon">${icon('lock', 'icon-sm')}</span>
        ` : `
            <p class="note-card-preview">${escapeHtml(note.content.substring(0, 60))}${note.content.length > 60 ? '...' : ''}</p>
        `}
    </div>`;
}

function filterNotes(notes) {
    let result = notes;
    if (currentFilter === 'active') {
        result = notes.filter(n => !n.destroyed);
    } else if (currentFilter === 'expired') {
        result = notes.filter(n => n.destroyed);
    }
    if (searchQuery) {
        const q = searchQuery.toLowerCase();
        result = result.filter(n => n.title.toLowerCase().includes(q));
    }
    return result;
}

function renderNotesList() {
    const listEl = document.getElementById('notesList');
    if (!listEl) return;
    const notes = checkExpiredNotes();
    const filtered = filterNotes(notes);
    listEl.innerHTML = filtered.length === 0 ? renderEmptyState() : filtered.map(n => renderNoteCard(n)).join('');
    // Re-bind note card clicks
    listEl.querySelectorAll('.note-card:not(.destroyed)').forEach(card => {
        card.addEventListener('click', () => {
            const id = card.dataset.noteId;
            navigateTo('detail', id);
        });
    });
}

// ===== CREATE SCREEN =====
function renderCreate() {
    const settings = loadSettings();
    return `
    <div class="screen" id="create">
        <div class="screen-header">
            <button class="icon-btn glass-panel" id="createBack">
                ${icon('arrowLeft')}
            </button>
            <h2>New Secure Note</h2>
        </div>

        <div class="create-form">
            <input type="text" class="title-input" placeholder="Note title..." id="noteTitle">
            <textarea class="content-textarea" placeholder="Write your secure note here..." id="noteContent"></textarea>

            <!-- Timer -->
            <div style="display:flex;flex-direction:column;gap:10px;">
                <div class="section-label">
                    ${icon('flame', 'icon-sm')}
                    Self-Destruct Timer
                </div>
                <div class="timer-options">
                    <button class="timer-btn" data-timer="30">30m</button>
                    <button class="timer-btn active" data-timer="60">1h</button>
                    <button class="timer-btn" data-timer="360">6h</button>
                    <button class="timer-btn" data-timer="1440">24h</button>
                </div>
            </div>

            <!-- Security -->
            <div style="display:flex;flex-direction:column;gap:14px;">
                <div class="security-section-label">Security Options</div>

                <div class="security-option glass-card">
                    <div class="security-option-left">
                        <div class="security-option-icon" id="pwIcon">${icon('lock', 'icon-sm')}</div>
                        <label for="togglePw">Password Protect</label>
                    </div>
                    <button class="toggle" id="togglePw"><div class="knob"></div></button>
                </div>

                <div class="security-option glass-card">
                    <div class="security-option-left">
                        <div class="security-option-icon active" id="otvIcon">${icon('eye', 'icon-sm')}</div>
                        <label for="toggleOtv">One-Time View</label>
                    </div>
                    <button class="toggle on" id="toggleOtv"><div class="knob"></div></button>
                </div>

                <div class="security-option glass-card">
                    <div class="security-option-left">
                        <div class="security-option-icon" id="bsIcon">${icon('cameraOff', 'icon-sm')}</div>
                        <label for="toggleBs">Block Screenshots</label>
                    </div>
                    <button class="toggle" id="toggleBs"><div class="knob"></div></button>
                </div>
            </div>
        </div>

        <div class="create-btn-container">
            <button class="create-btn" id="createNoteBtn">
                ${icon('flame', 'icon-sm')}
                Create Secure Note
            </button>
        </div>
    </div>`;
}

// ===== DETAIL SCREEN =====
function renderDetail() {
    const note = currentNoteId ? getNote(currentNoteId) : null;
    if (!note) {
        return `<div class="screen" id="detail">
            <div class="screen-header">
                <button class="icon-btn glass-panel" id="detailBack">${icon('arrowLeft')}</button>
                <h2>Note not found</h2>
            </div>
        </div>`;
    }

    if (note.destroyed) {
        return `<div class="screen" id="detail">
            <div class="detail-header">
                <button class="icon-btn glass-panel" id="detailBack">${icon('arrowLeft')}</button>
                <h2>${escapeHtml(note.title)}</h2>
                <div style="width:40px;"></div>
            </div>
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--gray-500);">
                ${icon('wind', 'icon-xl')}
                <p style="margin-top:16px;font-size:16px;font-weight:600;">This note has been destroyed</p>
                <p style="margin-top:8px;font-size:13px;">It vanished into thin air</p>
            </div>
        </div>`;
    }

    const time = getTimeRemaining(note.expiresAt);
    const totalMs = note.timerMinutes * 60 * 1000;
    const elapsed = Date.now() - note.createdAt;
    const fraction = Math.max(0, 1 - (elapsed / totalMs));
    const circumference = 2 * Math.PI * 82;
    const dashoffset = circumference * (1 - fraction);

    return `
    <div class="screen" id="detail">
        <div class="detail-header">
            <button class="icon-btn glass-panel" id="detailBack">${icon('arrowLeft')}</button>
            <h2>${escapeHtml(note.title)}</h2>
            <button class="icon-btn glass-panel" id="detailMore">${icon('moreVertical')}</button>
        </div>

        <div class="detail-content">
            <!-- Timer Ring -->
            <div class="timer-ring-container">
                <svg viewBox="0 0 180 180" width="180" height="180">
                    <circle class="timer-ring-bg" cx="90" cy="90" r="82"/>
                    <circle class="timer-ring-progress" cx="90" cy="90" r="82"
                        stroke-dasharray="${circumference}"
                        stroke-dashoffset="${dashoffset}"
                        id="timerProgress"/>
                </svg>
                <div class="timer-ring-text">
                    <span class="time" id="timerText">${time.text}</span>
                    <span class="label">Self-Destruct</span>
                </div>
            </div>

            <!-- Note Content -->
            <div class="note-content-box glass-card">
                <p>${escapeHtml(note.content).replace(/\n/g, '<br>')}</p>
            </div>

            <!-- Actions -->
            <div class="detail-actions">
                <button class="action-btn action-btn-copy" id="btnCopy">
                    ${icon('copy', 'icon-sm')}
                    Copy
                </button>
                <button class="action-btn action-btn-share" id="btnShare">
                    ${icon('link', 'icon-sm')}
                    Share
                </button>
                <button class="action-btn action-btn-burn" id="btnBurn">
                    ${icon('flame', 'icon-sm')}
                    Burn
                </button>
            </div>
        </div>

        <!-- Warning -->
        <div class="warning-banner">
            ${icon('alertTriangle', 'icon-sm')}
            <p><strong>Warning:</strong> This note will be permanently deleted when the timer expires.</p>
        </div>
    </div>`;
}

function renderDetailTimer() {
    const note = currentNoteId ? getNote(currentNoteId) : null;
    if (!note || note.destroyed) return;

    const time = getTimeRemaining(note.expiresAt);
    const timerText = document.getElementById('timerText');
    const timerProgress = document.getElementById('timerProgress');

    if (timerText) timerText.textContent = time.text;

    if (timerProgress) {
        const totalMs = note.timerMinutes * 60 * 1000;
        const elapsed = Date.now() - note.createdAt;
        const fraction = Math.max(0, 1 - (elapsed / totalMs));
        const circumference = 2 * Math.PI * 82;
        timerProgress.setAttribute('stroke-dashoffset', circumference * (1 - fraction));
    }

    if (time.expired) {
        navigateTo('detail', currentNoteId);
    }
}

// ===== SETTINGS SCREEN =====
function renderSettings() {
    const settings = loadSettings();
    return `
    <div class="screen" id="settings">
        <h1 class="settings-title">Settings</h1>

        <div class="settings-content">
            <!-- Profile -->
            <div class="profile-card glass-card">
                <div class="profile-avatar">${settings.userName.substring(0, 2).toUpperCase()}</div>
                <div class="profile-info">
                    <h3>${escapeHtml(settings.userName)}</h3>
                    <p>${escapeHtml(settings.userHandle)}</p>
                </div>
            </div>

            <!-- Security -->
            <div>
                <div class="settings-section-title amber">Security</div>
                <div class="settings-group glass-panel">
                    <div class="settings-item">
                        <div class="settings-item-left">
                            <div class="settings-icon">${icon('fingerprint', 'icon-sm')}</div>
                            <span>App Lock</span>
                        </div>
                        <button class="toggle ${settings.appLock ? 'on' : ''}" id="settingsAppLock"><div class="knob"></div></button>
                    </div>
                    <div class="settings-item">
                        <div class="settings-item-left">
                            <div class="settings-icon">${icon('clock', 'icon-sm')}</div>
                            <span>Default Timer</span>
                        </div>
                        <div class="settings-value">
                            ${settings.defaultTimer >= 60 ? (settings.defaultTimer / 60) + ' hour' : settings.defaultTimer + ' min'}
                            ${icon('chevronRight', 'icon-sm')}
                        </div>
                    </div>
                    <div class="settings-item">
                        <div class="settings-item-left">
                            <div class="settings-icon">${icon('cameraOff', 'icon-sm')}</div>
                            <span>Block Screenshots</span>
                        </div>
                        <button class="toggle ${settings.blockScreenshots ? 'on' : ''}" id="settingsBlockSS"><div class="knob"></div></button>
                    </div>
                </div>
            </div>

            <!-- Privacy -->
            <div>
                <div class="settings-section-title gray">Privacy</div>
                <div class="settings-group glass-panel">
                    <div class="settings-item">
                        <div class="settings-item-left">
                            <div class="settings-icon">${icon('shield', 'icon-sm')}</div>
                            <span>Local Encryption</span>
                        </div>
                        <span class="settings-badge">AES-256</span>
                    </div>
                    <div class="settings-item">
                        <div class="settings-item-left">
                            <div class="settings-icon">${icon('cloudOff', 'icon-sm')}</div>
                            <span>No Cloud Storage</span>
                        </div>
                        <span class="settings-enabled">Enabled</span>
                    </div>
                </div>
            </div>

            <!-- Delete All -->
            <button class="delete-all-btn" id="deleteAllBtn">
                ${icon('trash2', 'icon-sm')}
                Delete All Notes
            </button>

            <!-- Footer -->
            <div class="settings-footer">
                <p>SafeNote v1.0</p>
                <p>Nothing Stored. Nothing Tracked.</p>
            </div>
        </div>

        ${renderBottomNav('settings')}
    </div>`;
}

// ===== BOTTOM NAV =====
function renderBottomNav(active) {
    return `
    <div class="bottom-nav">
        <button class="nav-item ${active === 'notes' ? 'active' : ''}" data-nav="home">
            ${icon('fileText')}
            <span>Notes</span>
        </button>
        <button class="nav-item ${active === 'shared' ? 'active' : ''}" data-nav="home">
            ${icon('share2')}
            <span>Shared</span>
        </button>
        <button class="nav-item ${active === 'settings' ? 'active' : ''}" data-nav="settings">
            ${icon('settings')}
            <span>Settings</span>
        </button>
    </div>`;
}

// ===== EVENTS =====
function bindEvents() {
    // Bottom nav
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            navigateTo(btn.dataset.nav);
        });
    });

    // FAB
    const fab = document.getElementById('fabCreate');
    if (fab) fab.addEventListener('click', () => navigateTo('create'));

    // Search toggle
    const toggleSearch = document.getElementById('toggleSearch');
    if (toggleSearch) {
        toggleSearch.addEventListener('click', () => {
            const bar = document.getElementById('searchBar');
            if (bar) {
                bar.style.display = bar.style.display === 'none' ? 'block' : 'none';
                if (bar.style.display === 'block') {
                    document.getElementById('searchInput').focus();
                }
            }
        });
    }

    // Search input
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            renderNotesList();
        });
    }

    // Filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentFilter = btn.dataset.filter;
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderNotesList();
        });
    });

    // Note cards
    document.querySelectorAll('.note-card:not(.destroyed)').forEach(card => {
        card.addEventListener('click', () => {
            navigateTo('detail', card.dataset.noteId);
        });
    });

    // Create screen
    const createBack = document.getElementById('createBack');
    if (createBack) createBack.addEventListener('click', () => navigateTo('home'));

    // Timer buttons
    document.querySelectorAll('.timer-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.timer-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Toggle switches (create screen)
    bindToggle('togglePw', 'pwIcon');
    bindToggle('toggleOtv', 'otvIcon');
    bindToggle('toggleBs', 'bsIcon');

    // Create note button
    const createBtn = document.getElementById('createNoteBtn');
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            const title = document.getElementById('noteTitle').value.trim();
            const content = document.getElementById('noteContent').value.trim();
            if (!content && !title) {
                showToast('Please write something first');
                return;
            }
            const activeTimer = document.querySelector('.timer-btn.active');
            const timerMinutes = activeTimer ? parseInt(activeTimer.dataset.timer) : 60;
            const pw = document.getElementById('togglePw').classList.contains('on');
            const otv = document.getElementById('toggleOtv').classList.contains('on');
            const bs = document.getElementById('toggleBs').classList.contains('on');

            createNote({
                title: title || 'Untitled Note',
                content,
                timerMinutes,
                passwordProtect: pw,
                oneTimeView: otv,
                blockScreenshots: bs,
            });

            showToast('Secure note created!');
            navigateTo('home');
        });
    }

    // Detail screen
    const detailBack = document.getElementById('detailBack');
    if (detailBack) detailBack.addEventListener('click', () => navigateTo('home'));

    const btnCopy = document.getElementById('btnCopy');
    if (btnCopy) {
        btnCopy.addEventListener('click', () => {
            const note = getNote(currentNoteId);
            if (note) {
                navigator.clipboard.writeText(note.content).then(() => {
                    showToast('Copied to clipboard!');
                }).catch(() => {
                    showToast('Failed to copy');
                });
            }
        });
    }

    const btnShare = document.getElementById('btnShare');
    if (btnShare) {
        btnShare.addEventListener('click', () => {
            showToast('Share feature coming soon');
        });
    }

    const btnBurn = document.getElementById('btnBurn');
    if (btnBurn) {
        btnBurn.addEventListener('click', () => {
            showDialog(
                'Burn Note?',
                'This will permanently destroy this note. This action cannot be undone.',
                'Burn It',
                () => {
                    destroyNote(currentNoteId);
                    showToast('Note destroyed!');
                    navigateTo('home');
                }
            );
        });
    }

    // Settings toggles
    bindSettingsToggle('settingsAppLock', 'appLock');
    bindSettingsToggle('settingsBlockSS', 'blockScreenshots');

    // Delete all
    const deleteAllBtn = document.getElementById('deleteAllBtn');
    if (deleteAllBtn) {
        deleteAllBtn.addEventListener('click', () => {
            showDialog(
                'Delete All Notes?',
                'All your notes will be permanently destroyed. This cannot be undone.',
                'Delete All',
                () => {
                    deleteAllNotes();
                    showToast('All notes deleted');
                    navigateTo('home');
                }
            );
        });
    }

    // Start detail timer update
    if (currentScreen === 'detail') {
        clearAllTimerIntervals();
        const interval = setInterval(renderDetailTimer, 1000);
        timerIntervals.push(interval);
    } else {
        clearAllTimerIntervals();
    }
}

function clearAllTimerIntervals() {
    timerIntervals.forEach(i => clearInterval(i));
    timerIntervals = [];
}

function bindToggle(toggleId, iconId) {
    const toggle = document.getElementById(toggleId);
    if (toggle) {
        toggle.addEventListener('click', () => {
            toggle.classList.toggle('on');
            const iconEl = document.getElementById(iconId);
            if (iconEl) iconEl.classList.toggle('active');
        });
    }
}

function bindSettingsToggle(toggleId, settingKey) {
    const toggle = document.getElementById(toggleId);
    if (toggle) {
        toggle.addEventListener('click', () => {
            toggle.classList.toggle('on');
            const settings = loadSettings();
            settings[settingKey] = toggle.classList.contains('on');
            saveSettings(settings);
        });
    }
}

// ===== TOAST =====
function showToast(message) {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
    }
}

// ===== DIALOG =====
function showDialog(title, message, confirmText, onConfirm) {
    const overlay = document.getElementById('dialog');
    if (!overlay) return;

    overlay.innerHTML = `
    <div class="dialog">
        <h3>${title}</h3>
        <p>${message}</p>
        <div class="dialog-actions">
            <button class="dialog-btn dialog-btn-cancel" id="dialogCancel">Cancel</button>
            <button class="dialog-btn dialog-btn-danger" id="dialogConfirm">${confirmText}</button>
        </div>
    </div>`;

    overlay.classList.add('show');

    document.getElementById('dialogCancel').addEventListener('click', () => {
        overlay.classList.remove('show');
    });

    document.getElementById('dialogConfirm').addEventListener('click', () => {
        overlay.classList.remove('show');
        onConfirm();
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('show');
    });
}

// ===== HELPERS =====
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getFlameSmall() {
    return `<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" width="18" height="18"><path d="M12 23c-3.6 0-8-2.4-8-7.5 0-3.8 2.6-6.8 4-8.2.3-.3.8-.1.8.3v1.9c0 .3.3.5.6.4C11.8 8.3 13.5 5.5 14 2.5c.1-.4.5-.6.8-.3C17.6 4.8 22 9.5 22 15.5 22 20.6 18.6 23 12 23z"/></svg>`;
}
