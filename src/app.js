/* ReadySet UI. Vanilla JS, one render() per view, event delegation on data-action. */
(function () {
  'use strict';
  // Never run inside another site's frame (meta CSP cannot set frame-ancestors). The claude.ai copy is the one page
  // a host frames on purpose: only there is window.claude provided, and a site framing the phone app cannot put it in.
  const hosted = (() => { try { return !!(window.claude && typeof window.claude.use === 'function'); } catch (e) { return false; } })();
  try { if (window.top !== window.self && !hosted) { document.documentElement.innerHTML = ''; return; } } catch (e) { document.documentElement.innerHTML = ''; return; }
  const E = window.Engine;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LIFTS = ['squat', 'bench', 'deadlift'];
  const LIFTNAME = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
  const DIFF = ['', 'Easy', 'Solid', 'Very hard', 'Crushed me'];
  const FELT = ['', 'easy', 'solid', 'very hard', 'crushing']; // the same answers in a sentence ("felt very hard")
  const DAYSHORT = { A: 'SQ', B: 'BP', C: 'DL', D: 'BV' }; // squat, bench press, deadlift, bench variation
  const arrows = (l) => esc(l).replace(/ -&gt; /g, ' → ');

  let state = null;
  let view = 'today';
  const ui = { checkin: null, sheet: null, timer: null, confirm: null, setupStep: 0, draft: null, expand: {}, importText: '' };

  // ---------- Dates ----------
  function todayISO(d) { d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  // One formatter each, not a new one per label. UTC on both sides, so a date never shifts when the phone changes time zone.
  let DF, DFL; const utcDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  function fmtDate(iso) { DF = DF || new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }); return DF.format(utcDay(iso)); }
  function fmtDateLong(iso) { DFL = DFL || new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); return DFL.format(utcDay(iso)); }
  function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }

  // ---------- Storage ----------
  // Every state object that enters from outside the running page is rebuilt by the sanitizer:
  // the device's own storage is trusted (it may carry the undo snapshot); anything pasted or shared
  // is not. A state that cannot even build a session is refused rather than kept.
  function cleanState(raw, trusted) {
    const st = E.sanitizeState(raw, { trusted });
    E.positionLabel(st);
    const dayIdx = st.program.dayIdx;
    for (let d = 0; d < E.DAYS.length; d++) { st.program.dayIdx = d; E.buildSession(st, 'full'); }
    st.program.dayIdx = dayIdx;
    return st;
  }
  const Store = {
    key: 'readyset.v1', db: null, timer: null, chain: Promise.resolve(), lastError: null, last: null, unreadable: null, size: 0, fullAt: -1, // fullAt: the updatedAt of the last uncached pack that reached the disk
    // null when nothing is stored; a value that is stored but cannot be read is kept aside (never
    // overwritten) and reported, so the recovery screen can offer it.
    loadLocal() {
      let t = null; try { t = localStorage.getItem(this.key); } catch (e) { return null; }
      this.read = t;
      if (!t) return null;
      this.size = t.length;
      try { const v = JSON.parse(t); if (v && typeof v === 'object' && !Array.isArray(v)) { this.last = t; return v; } } catch (e) { /* fall through */ } // last: what is on disk, so a first save that packs to the same bytes writes nothing
      this.unreadable = t; return null;
    },
    // At boot (A14-H-01): the sanitizer rebuilds every object in its own key order and fills in a few
    // empty fields the window that wrote them left out (an exercise's autoCut 0, the open session's
    // durationMin 0), so the same data packs to other bytes. A stored copy that holds this very data
    // (sameData) counts as this window's own bytes: a window that changed nothing writes nothing when
    // it hides or closes, and the other window is not put behind. Anything else (a repair, a merge, an
    // older build's format) still differs and is written as before.
    // The pack goes through the per-session cache (the same bytes as pack(), from objects nothing has
    // touched yet), so the first tick after iOS reopens the page does not pack years of history again,
    // and a disk that already holds this data counts as the uncached pack on the way out (fullAt).
    // It packs every session once (150 ms at 4x CPU with three years logged), so boot runs it just after the
    // first frame is drawn (C1P9-02); anything that saves or compares stored bytes before then runs it first,
    // on the state as it then is, so what reaches the disk is the same as when it ran before the render.
    pending: null,
    adoptSoon(s) { this.pending = s; const go = () => this.adoptPending(); requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 1000); }, // the second: a page booted hidden draws no frame
    adoptPending() { const s = this.pending; if (!s) return; this.pending = null; if (s === state) this.adopt(s); },
    adopt(s) {
      const t = this.last; if (!t) return;
      try { const j = packState(s); if (j === t || sameData(JSON.parse(t), JSON.parse(j))) { this.last = j; this.fullAt = s.updatedAt; } } catch (e) { /* keep the bytes read: the first save writes */ }
    },
    saveLocal(s, full) { // full: pack every session afresh (on the way out), not from the cache
      if (this.stale) return; // another window saved newer data: this one is behind and never writes its older copy over it
      this.adoptPending();
      let json; try { json = full ? pack(s) : packState(s); } catch (e) { this.lastError = 'Not saved: the data could not be written. Keep ReadySet open and tap Save backup.'; try { renderSaveBar(); } catch (e2) { /* before the page is ready */ } return; } // never fail silently
      if (json === this.last) { if (full) this.fullAt = s.updatedAt; return; } // nothing changed since the last write (app switches, double saves)
      const ok = () => { if (this.lastError) { this.lastError = null; try { renderSaveBar(); } catch (e) { /* before the page is ready */ } } };
      try { localStorage.setItem(this.key, json); this.last = json; this.size = json.length; if (full) this.fullAt = s.updatedAt; ok(); }
      catch (e) {
        // Full: try once more without the Undo copy (the one large optional item). The live state is
        // never trimmed piecemeal: if that write lands, the Undo goes as a whole, so no half of it can run.
        if (s.undo) { try { const j2 = packState(Object.assign({}, s, { undo: null })); localStorage.setItem(this.key, j2); this.last = j2; this.size = j2.length; s.undo = null; ok(); return; } catch (e2) { /* still full */ } }
        this.lastError = s && s.current ? 'Sets not saved: storage full or blocked. Keep ReadySet open, finish, then tap Save backup.' // a backup holds a session once it is finished
          : 'Not saved: storage full or blocked. Keep ReadySet open and tap Save backup.'; // no session open: there are no sets to finish
        try { renderSaveBar(); } catch (e3) { /* before the page is ready */ }
      }
    },
    async init() {
      let local = this.loadLocal();
      try {
        if (window.claude && typeof window.claude.use === 'function') {
          this.waited = true; // see moved()
          const db = await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 5000))]);
          if (db) {
            // Read and merge (appcore.js accountOpen: sessions by id, deleted ids left out), then write.
            const m = await window.AppCore.accountOpen(db, local, 8000);
            local = m.state;
            this.db = db; // only after both reads and the merge worked: a failed read is never followed by writes over the account copy
            const send = () => { if (m.pushAll && m.state) this.pushAll(m.state); for (const x of m.pushSessions) this.pushSession(x); };
            if (this.moved() !== undefined) this.held = send; else send(); // another window saved meanwhile: boot first finds out whether this one is behind (then it pushes nothing)
            for (const id of m.deleteIds) this.send(() => db.doc('sessions/' + id).delete());
          }
        }
      } catch (e) { this.db = null; /* fall back to local, and write nothing to the account */ }
      return local;
    },
    // A page that waits for the account (up to 5 s, then its reads) cannot act on a storage event that comes
    // meanwhile: it has no data yet. So boot asks once it has: the bytes stored now if another window changed
    // them since loadLocal read them (null: removed), else undefined. Without the account nothing waits.
    read: null, waited: false, held: null,
    moved() { if (!this.waited) return undefined; let t; try { t = localStorage.getItem(this.key); } catch (e) { return undefined; } return t !== this.read ? t : undefined; },
    // stale: set by the storage handler (another window stored newer data while this one has a session
    // open). From then on this window is behind: it writes nothing, and it reloads onto the newer copy
    // the moment it is looked at or touched (refreshStale). It is never cleared: only the reload ends it.
    stale: false,
    save(s) {
      if (this.stale) return; this.adoptPending(); // see saveLocal: the account copy must not get the older state either. The boot's compare runs before the time moves
      s.updatedAt = Date.now();
      this.saveLocal(s);
      if (!this.db) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { this.timer = null; this.pushState(s); }, 1200); // sent: a hide (flush) has nothing left to send (C2P1-01)
    },
    flush() { if (this.db && this.timer) { clearTimeout(this.timer); this.timer = null; this.pushState(state); } },
    // Account pushes: a window that is behind sends nothing either (the tap that triggers its reload
    // still runs its handler, and a push queued before it fell behind would carry the older copy).
    pushState(s) {
      if (!this.db || this.stale) return;
      const copy = Object.assign({}, s); delete copy.sessions;
      copy.settings = Object.assign({}, s.settings);
      this.send(() => this.db.doc('app/state').set(copy));
    },
    pushSession(sess) {
      if (!this.db || this.stale) return;
      this.send(() => this.db.doc('sessions/' + sess.id).set(sess));
    },
    // One write at a time, in order. A write that fails or takes over 8 s (as accountOpen's reads) is given up, so the
    // next one goes (C1P4-D02); the page's next open merges and pushes again whatever did not land.
    send(f) { this.chain = this.chain.then(() => window.AppCore.timed(f(), 8000)).catch(() => {}); },
    pushAll(s) { if (this.stale) return; this.pushState(s); for (const x of s.sessions || []) this.pushSession(x); },
    // The id is kept on the state too (account copy only), so a delete that never lands stays deleted.
    deleteSession(id) { if (!this.db || this.stale) return; state.deletedIds = window.AppCore.noteDeleted(state.deletedIds, id); this.send(() => this.db.doc('sessions/' + id).delete()); },
  };
  // Two parsed copies of the data hold the same: keys in any order, and a key only one of them has
  // counts only when it holds nothing (0, false, null or '', which the sanitizer fills in when missing).
  const blank = (v) => v === 0 || v === false || v === null || v === '';
  function sameData(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!sameData(a[i], b[i])) return false; return true; }
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    for (const k of Object.keys(a)) if (has(b, k) ? !sameData(a[k], b[k]) : !blank(a[k])) return false;
    for (const k of Object.keys(b)) if (!has(a, k) && !blank(b[k])) return false;
    return true;
  }
  function save() { Store.save(state); }
  // A failed save is not a one-off toast: a bar stays at the top of every screen until a save works.
  function renderSaveBar() {
    keepScrollSpot(() => {
      const old = $('#save-bar'); if (old) old.remove();
      if (!Store.lastError) return;
      const bar = document.createElement('div'); bar.id = 'save-bar'; bar.className = 'update-bar save-bar'; bar.setAttribute('role', 'alert');
      bar.innerHTML = `<span>${esc(Store.lastError)}</span><button class="btn sm" data-action="share-backup">Save backup</button>`;
      const app = $('#app'); if (app) app.insertBefore(bar, app.firstChild);
    });
  }
  // A bar put above the scrolling area (or taken away) moves everything in it down (or up) by the bar's
  // height, and it comes on its own, not from a tap: the app was opened, or a save failed. Scroll by the
  // same amount, so the set you were about to tap stays under your finger (A15-C1-01).
  function keepScrollSpot(change) {
    const sc = document.getElementById('scroller'), was = sc ? sc.getBoundingClientRect().top : 0;
    change();
    if (sc) { const dy = sc.getBoundingClientRect().top - was; if (Math.abs(dy) >= 1) sc.scrollTop += dy; }
  }

  // ---------- Backups ----------
  // The phone's storage is the only copy of the data, and on iOS deleting the home-screen icon
  // deletes it. So: a share-sheet backup file (Files, iCloud Drive, AirDrop) and a clipboard copy.
  // Backing up is the owner's call: no reminders, only the optional one-tap offer after a session.
  // kind: how this copy is being saved. The copy records its own time, so data restored from it
  // knows that everything in it was backed up.
  // iOS never replaces a file from the share sheet (it saves "name 2"), so each backup gets a dated
  // name that sorts by time. Every file is a complete snapshot (keep the last few, in case the newest
  // was taken after a mistake).
  function backupName() {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return `readyset-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  }
  // What is stored, and the per-session cache that keeps a set tick from re-packing years of
  // history, live in appcore.js (tests/app_units.js runs them in node).
  const { pack, packState, touchSession } = window.AppCore;
  function backupCopy(kind) {
    const copy = Object.assign({}, state); copy.settings = Object.assign({}, state.settings);
    for (const k of ['current', 'undo', 'timer', 'backupOffer', 'deletedIds']) delete copy[k]; // deletedIds: the account copy's own bookkeeping, not the training record
    copy.lastBackupAt = Date.now(); copy.lastBackupKind = kind || 'file';
    return copy;
  }
  function backupJSON(kind) { return pack(backupCopy(kind)); } // the file itself is packed afresh, never from the cache
  // The size the Settings card and the after-session offer quote: the same bytes through the per-session
  // cache (a full pack took 150 ms at 4x CPU with three years logged, on every first Settings visit, C1P9-01),
  // so it can follow every save: an edit of an older session changes it too.
  let sizeCache = { key: '', text: '' };
  function backupSizeText() {
    const key = `${state.updatedAt || 0}:${state.sessions.length}:${state.lastBackupAt || 0}`;
    if (sizeCache.key !== key) { const n = packState(backupCopy('file')).length; sizeCache = { key, text: n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB` }; }
    return sizeCache.text;
  }
  function noteBackup(kind) { state.lastBackupAt = Date.now(); state.lastBackupKind = kind; state.backupOffer = false; Store.saveLocal(state); }
  function sessionsSinceBackup() { const t = state.lastBackupAt || 0; return state.sessions.filter(s => !s.skipped && (s.savedAt || s.ts || 0) > t).length; }
  // Share the backup file. A backup counts only when the share sheet reports success; a share that
  // fails for any reason (one already open, not allowed) just says so. The save-dialog and download
  // fallbacks are for browsers without a share sheet, where they are the only way to hand over a file.
  let sharing = false;
  async function shareBackup() {
    if (sharing) return;
    const json = backupJSON('file'), name = backupName();
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      sharing = true;
      try { await navigator.share({ files: [file] }); /* file only: a title or text is saved as a second file */ noteBackup('file'); toast('Backup shared'); render(); }
      catch (e) { if (!(e && e.name === 'AbortError')) toast('The share sheet did not open. Try again.'); }
      sharing = false;
      return;
    }
    // No share sheet (most desktop browsers). Where there is a save dialog (Chrome, Edge), it says when
    // the file is written: the backup counts only then, and a cancel counts nothing. A plain download
    // gives the page no signal at all, so it counts from the moment it starts, and says only that.
    if (typeof window.showSaveFilePicker === 'function') {
      sharing = true;
      let h = null;
      try { h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'ReadySet backup', accept: { 'application/json': ['.json'] } }] }); }
      catch (e) { if (e && e.name === 'AbortError') { sharing = false; return; } h = null; } // cancelled: nothing saved. Not allowed here (a framed page): download instead
      if (h) {
        try { const w = await h.createWritable(); await w.write(json); await w.close(); sharing = false; noteBackup('file'); toast('Backup file saved'); render(); }
        catch (e) { sharing = false; toast('The backup file could not be written. Try again, or copy the backup.'); }
        return;
      }
      sharing = false;
    }
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      noteBackup('file'); toast('Backup download started. Check it reached your Downloads.'); render();
    } catch (e) { copyBackup(); }
  }
  function copyBackup() { const txt = backupJSON('clipboard'); const ok = () => { noteBackup('clipboard'); toast('Backup copied. Paste it into Notes.'); render(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => fallbackCopy(txt)); else fallbackCopy(txt); }
  function addLog(msg) { state.log.unshift({ date: todayISO(), msg }); if (state.log.length > 200) state.log.length = 200; }

  // ---------- Toast / confirm ----------
  // Unused home-bar padding. Where an iPhone home-screen app ends above the screen's bottom edge
  // (iOS sized it as screen minus status bar), the home indicator is outside the app, so the gap kept
  // for it under the tab labels is wasted and comes out. This only ever removes padding: nothing is
  // sized or placed beyond the height iOS reports, so the tab bar cannot leave the screen.
  function fitBottom() {
    let endsShort = false;
    try {
      if (navigator.standalone === true && screen.width > 0 && screen.height > 0 && document.body) {
        const probe = document.createElement('div');
        probe.style.cssText = 'position:absolute;visibility:hidden;height:0;padding-top:env(safe-area-inset-top,0px)';
        document.body.appendChild(probe); const top = probe.offsetHeight; probe.remove();
        const portrait = window.innerHeight >= window.innerWidth;
        const long = Math.max(screen.width, screen.height), shortSide = Math.min(screen.width, screen.height);
        const fillsWidth = Math.abs(window.innerWidth - (portrait ? shortSide : long)) <= 2;
        const gap = (portrait ? long : shortSide) - window.innerHeight;
        endsShort = fillsWidth && top > 0 && gap > 0 && Math.abs(gap - top) <= 4;
      }
    } catch (e) { endsShort = false; }
    if (endsShort) document.documentElement.style.setProperty('--sab', '8px'); // a small gap, so the bar does not sit flush on the edge
    else document.documentElement.style.removeProperty('--sab');
  }
  fitBottom();
  window.addEventListener('resize', fitBottom);
  let chartRz = 0; window.addEventListener('resize', () => { clearTimeout(chartRz); chartRz = setTimeout(() => { if (view === 'history' && state && state.setupDone) drawCharts(); }, 150); });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (view === 'history' && state && state.setupDone) drawCharts(); }); } catch (e) { /* older browsers */ }
  document.addEventListener('toggle', (ev) => { const el = ev.target; if (el && el.classList && el.classList.contains('session-item') && el.dataset.id) { ui.histOpen = ui.histOpen || Object.create(null); if (el.open) { ui.histOpen[el.dataset.id] = 1; fillHistBody(el); } else delete ui.histOpen[el.dataset.id]; } }, true);
  // The toggle event comes after the row has opened (a frame can paint in between), so a tap or key
  // on a closed session's summary fills its body first, before the browser opens it.
  document.addEventListener('click', (ev) => { const sm = ev.target && ev.target.closest && ev.target.closest('summary'); const el = sm && sm.parentElement; if (el && el.classList.contains('session-item') && !el.open) fillHistBody(el); }, true);
  window.addEventListener('orientationchange', () => setTimeout(fitBottom, 250));
  let fitRaf = 0;
  try { if (window.ResizeObserver) new ResizeObserver(() => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fitBottom(); }); }).observe(document.documentElement); } catch (e) { /* events above still cover it */ }
  function toast(msg, ms) {
    document.querySelectorAll('.toast').forEach(x => x.remove()); // one at a time: a newer message replaces the older
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; const live = $('#live'); if (live) live.textContent = live.textContent === msg ? msg + '\u00a0' : msg; // announced by the region that is always on the page: one added with its text already in it often is not read out
    t.addEventListener('click', () => t.remove());
    ($('#app') || document.body).appendChild(t); setTimeout(() => t.remove(), ms || Math.min(7000, 1800 + String(msg).length * 45));
  }
  // The tab bar and the dock above it (where the rest bar sits) show and hide together: setup and
  // the recovery screen have neither.
  function showChrome(on) { $('#tabbar').hidden = !on; const d = $('#dock'); if (d) d.hidden = !on; }
  // The page itself never scrolls (only #scroller does), but iOS pans it to make room for the
  // keyboard and can leave it there, most of all when the focused field is replaced by a re-render
  // (a tick rebuilds the set rows), which sends no focusout. Put it back whenever no field has
  // focus; never while you type, and never while the page is pinch-zoomed.
  function fieldFocused() { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
  function resyncPage() {
    try {
      if (fieldFocused()) return;
      const vv = window.visualViewport; if (vv && vv.scale > 1.01) return;
      if (window.scrollX || window.scrollY || document.documentElement.scrollTop || document.documentElement.scrollLeft) window.scrollTo(0, 0);
      if (document.body.scrollTop || document.body.scrollLeft) { document.body.scrollTop = 0; document.body.scrollLeft = 0; }
    } catch (e) { /* only a correction */ }
  }
  function resyncSoon() { [0, 160, 450].forEach(ms => setTimeout(resyncPage, ms)); } // the keyboard takes about a third of a second to close
  document.addEventListener('focusout', () => setTimeout(resyncPage, 120));
  window.addEventListener('scroll', resyncPage, { passive: true });
  window.addEventListener('pageshow', resyncSoon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resyncSoon(); });
  try { if (window.visualViewport) { window.visualViewport.addEventListener('resize', () => setTimeout(resyncPage, 60)); window.visualViewport.addEventListener('scroll', () => setTimeout(resyncPage, 60)); } } catch (e) { /* older browsers */ }

  // ---------- Rest timer ----------
  // What iOS allows a home-screen web app: its JavaScript (the page's and the service worker's)
  // runs while ReadySet is on screen and for a few seconds after you switch away; then iOS freezes
  // it until you come back. So an alert can only fire on time while ReadySet is open. Built around
  // that: on screen the page chimes; in those first seconds away the service worker posts the one
  // banner (the page only tells it the rest is due, since iOS shows every notification it is given)
  // and keeps its deadline on disk; nothing frozen alerts late on top of you; the bar shows the clock
  // time the rest ends, and after it ends, how long ago (Rest done +1:10).
  let audioCtx = null;
  function tone(f, at, dur) { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.2, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(audioCtx.destination); o.start(at); o.stop(at + dur + 0.05); }
  // A rising three-note chime. Web Audio follows the Silent switch, so the bar flashes as well.
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const play = () => { const t0 = audioCtx.currentTime + 0.03; tone(880, t0, 0.22); tone(1175, t0 + 0.26, 0.22); tone(1568, t0 + 0.52, 0.4); };
      const asked = Date.now();
      if (audioCtx.state === 'running') play(); else audioCtx.resume().then(() => { if (Date.now() - asked < 1500) play(); }, () => {});
    } catch (e) { /* no audio */ }
    flashTimer();
  }
  // iOS starts audio suspended outside a tap and suspends it again after a call or an app switch,
  // so every tap during a session wakes it (nothing happens when it is already running).
  // A context can also come back from an app switch dead, reading 'running' with its clock stopped
  // (WebKit bugs 276016, 291892): it is replaced on the next tap.
  let audioSick = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !audioCtx) return;
    const c = audioCtx, t0 = c.currentTime;
    setTimeout(() => { if (c === audioCtx) audioSick = c.state === 'running' && c.currentTime === t0; }, 700);
  });
  function unlockAudio() { try {
    if (audioSick && audioCtx) { try { audioCtx.close().catch(() => {}); } catch (e) { /* ignore */ } audioCtx = null; }
    audioSick = false;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') { const c = audioCtx; c.resume().catch(() => {}); setTimeout(() => { if (c === audioCtx && c.state !== 'running') audioSick = true; }, 700); } // a tap could not wake it: the next tap replaces it
  } catch (e) { /* ignore */ } }
  function flashTimer() { const el = $('#timer'); if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  function postSw(msg) { try { const c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) { c.postMessage(msg); return true; } } catch (e) { /* ignore */ } return false; }
  function alertsOn() { try { return !!(state.settings.notify && 'Notification' in window && Notification.permission === 'granted'); } catch (e) { return false; } }
  // Hand the deadline to the service worker (again): a worker iOS restarted, or one a new build put
  // in place, picks it up from disk.
  function armSw() { const t = state && state.timer; if (t && !t.firedAt && alertsOn()) { if (t.end > Date.now()) postSw({ type: 'rest-schedule', at: t.end, body: t.label ? `Next: ${t.label}` : 'Next set' }); } else postSw({ type: 'rest-cancel' }); } // a deadline just passed is left alone: the worker's fired marker stops a second banner
  function clearRestNotes() { try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(reg => (reg && reg.getNotifications ? reg.getNotifications() : [])).then(ns => (ns || []).forEach(n => n.close())).catch(() => {}); } catch (e) { /* ignore */ } }
  function clearRestNotesSoon() { [1500, 6000].forEach(ms => setTimeout(() => { if (document.visibilityState === 'visible') clearRestNotes(); }, ms)); } // a worker thawing with us can post after the first clear, up to its 5 s limit
  let clockMemo = { at: 0, text: '' }; // asked every second; a date formatter is not free
  function clockAt(ts) { if (clockMemo.at !== ts) clockMemo = { at: ts, text: new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) }; return clockMemo.text; }
  function startTimer(seconds, label, src) {
    stopTimer(true);
    const end = Date.now() + seconds * 1000;
    if (src) src.timerSrc = true; // the set that started it: unticking or deleting that set stops it
    state.timer = { end, total: seconds, label: label || '', firedAt: 0 };
    ui.timer = { end, total: seconds, fired: false };
    armSw(); keepAwake();
    tickTimer(); scheduleTick();
  }
  function resumeTimer() {
    const t = state.timer; if (!t || !state.current) return;
    if (Date.now() - t.end > 60 * 60000) { state.timer = null; return; } // over an hour ago: that rest is history
    ui.timer = { end: t.end, total: t.total, fired: !!t.firedAt };
    armSw(); tickTimer(); scheduleTick();
  }
  // One tick just after each whole second (no 4-per-second polling); a frozen page catches up on return.
  function scheduleTick() {
    if (!ui.timer) return;
    clearTimeout(ui.timer.to);
    const left = ui.timer.end - Date.now();
    const ms = left > 0 ? (left % 1000) + 15 : 1000 - ((-left) % 1000) + 15;
    ui.timer.to = setTimeout(() => { tickTimer(); scheduleTick(); }, Math.max(30, Math.min(1015, ms)));
  }
  function stopTimer(quiet) {
    if (ui.timer) clearTimeout(ui.timer.to);
    ui.timer = null;
    if (state && state.current) state.current.exercises.forEach(e => e.sets.forEach(x => { if (x.timerSrc) delete x.timerSrc; }));
    if (state && state.timer) { state.timer = null; if (!quiet) postSw({ type: 'rest-cancel' }); }
    const el = $('#timer'); if (el) el.remove();
  }
  function tickTimer() {
    if (!ui.timer) return;
    let el = $('#timer');
    if (!el) {
      el = document.createElement('div'); el.id = 'timer'; el.className = 'timer'; el.setAttribute('role', 'timer'); el.setAttribute('aria-label', 'Rest timer');
      el.innerHTML = '<span class="t-main"><span class="t-time"></span><small class="t-sub"></small></span><span class="t-btns"></span>';
      ($('#dock') || $('#app') || document.body).appendChild(el); // above the tab bar's top edge, in the app's own frame
    }
    const now = Date.now(), left = Math.ceil((ui.timer.end - now) / 1000);
    if (left <= 0 && !ui.timer.fired) {
      const late = -left, visible = document.visibilityState === 'visible';
      if (visible || (alertsOn() && late <= 3)) {
        ui.timer.fired = true;
        if (state.timer && visible) { state.timer.firedAt = now; Store.saveLocal(state); } // hidden, it is only handed over: if iOS closes everything before the banner, a reopen still announces it
        if (visible) { postSw({ type: 'rest-cancel' }); clearRestNotes(); clearRestNotesSoon(); if (late <= 300) beep(); else flashTimer(); } // on screen: the chime, and no worker thawed later repeats it
        else { ui.timer.handed = true; if (!postSw({ type: 'rest-due', at: ui.timer.end, body: state.timer && state.timer.label ? `Next: ${state.timer.label}` : 'Next set' })) notifyRestDone(); } // still running just after you switched away: the worker posts the banner (or already has)
      } // hidden with nothing sent: the rest is announced (chime or flash) the moment you are back
    }
    el.classList.toggle('over', left <= 0);
    const a = Math.abs(left);
    const txt = left <= 0 ? `Rest done ${a >= 60 ? '+' + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0') : '+' + a + 's'}` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    const lab = state.timer && state.timer.label;
    const blocked = state.settings.notify && 'Notification' in window && Notification.permission === 'denied';
    const sub = left > 0 ? (blocked ? 'Alerts blocked in iPhone Settings' : `until ${clockAt(ui.timer.end)}${lab ? ' · ' + lab : ''}`) : (lab ? `Next: ${lab}` : 'Next set');
    const t1 = el.querySelector('.t-time'), t2 = el.querySelector('.t-sub');
    if (t1.textContent !== txt) t1.textContent = txt; // text only, so a tap mid-tick still lands on its button
    if (t2.textContent !== sub) t2.textContent = sub;
    const btns = el.querySelector('.t-btns');
    if (!btns.firstChild) btns.innerHTML = '<button data-action="timer-add" aria-label="Add 30 seconds">+30s</button><button data-action="timer-stop">Done</button>';
    if (left <= -3600) { stopTimer(); save(); }
  }

  // Notifications: a backup for the first seconds after switching away (see above).
  function enableNotify() {
    if (!('Notification' in window)) { toast('Notifications are not available in this browser'); state.settings.notify = false; render(); return; }
    let done = false;
    const finish = (p) => { if (done) return; done = true; state.settings.notify = p === 'granted'; if (p !== 'granted') toast(p === 'denied' && (() => { try { return Notification.permission === 'denied'; } catch (e) { return false; } })() ? 'Notifications are blocked for ReadySet. To allow them, open the iPhone Settings app, then Notifications.' : 'Notifications were not allowed'); armSw(); save(); render(); };
    try { const r = Notification.requestPermission(finish); if (r && typeof r.then === 'function') r.then(finish, () => finish('denied')); }
    catch (e) { finish('denied'); }
  }
  function notifyRestDone() {
    try {
      if (!alertsOn()) return;
      const t = state.timer, body = t && t.label ? `Next: ${t.label}` : 'Next set';
      const opts = { body, tag: 'readyset-rest-' + (t ? t.end : 0) };
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then(reg => { if (reg && reg.showNotification) reg.showNotification('Rest done', opts); else new Notification('Rest done', opts); }).catch(() => { try { new Notification('Rest done', opts); } catch (e) { /* ignore */ } });
      } else new Notification('Rest done', opts);
    } catch (e) { /* notifications unavailable */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !(ui.timer && !ui.timer.fired)) { clearRestNotes(); clearRestNotesSoon(); } // back in the app: an old 'Rest done' banner has done its job
    if (!ui.timer) return;
    if (document.visibilityState === 'visible') { tickTimer(); scheduleTick(); if (ui.timer && ui.timer.handed) { ui.timer.handed = false; if (state.timer) { state.timer.firedAt = Date.now(); Store.saveLocal(state); } flashTimer(); } } // a banner you may have missed: the bar says it too
    if (ui.timer && !ui.timer.fired) armSw(); // hide: the newest worker gets the deadline right before iOS freezes the page
  });
  window.addEventListener('pageshow', () => { if (ui.timer) { tickTimer(); scheduleTick(); } });

  // ---------- Wake lock ----------
  // The screen stays on while lifting, so the timer can alert.
  // One request at a time; if iOS drops it (Low Power Mode, a call) it is asked for again.
  let wakeLock = null, wakePending = false;
  function wantAwake() { const s = state && state.current; return !!(s && !s.backfill && s.phase === 'lift'); }
  async function keepAwake() {
    if (wakeLock && wakeLock.released === true) wakeLock = null; // its release event never reached us across a freeze
    if (!navigator.wakeLock || wakeLock || wakePending || !wantAwake() || document.visibilityState !== 'visible') return;
    wakePending = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!wantAwake() || document.visibilityState !== 'visible') { try { l.release(); } catch (e) { /* ignore */ } wakePending = false; return; } // finished while the request was out
      wakeLock = l; ui.wakeFail = false;
      l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; if (document.visibilityState === 'visible' && wantAwake()) setTimeout(keepAwake, 800); });
    } catch (e) { ui.wakeFail = true; }
    wakePending = false;
  }
  function releaseAwake() { const l = wakeLock; wakeLock = null; try { if (l) l.release(); } catch (e) { /* ignore */ } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state && state.current) keepAwake(); });

  // ---------- Helpers ----------
  function pctLabel(e) { return e.pctTM != null ? Math.round(e.pctTM * 100) + '% TM' : ''; }
  // The sessions the reviews read: this block's training sessions, not deload or easy-week ones, and
  // not those logged before an inserted deload (the block resumes at the same week afterwards).
  function inBlock(s) { const P = state.program; return s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx && !s.isRest && !s.isDeload && !(P.chronicSince && (s.ts || 0) < P.chronicSince); }
  function sessionsOfWeek() { const P = state.program; return state.sessions.filter(s => inBlock(s) && s.week === P.week); }
  // For the block-end review: the whole block back to its start or to a layoff restart, an early deload or easy week in it or not.
  function sessionsOfBlock() { const P = state.program; return state.sessions.filter(s => s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx && !s.isRest && !s.isDeload && !(P.blockSince && (s.ts || 0) < P.blockSince)); }
  function sessionsOfMeso() { return state.sessions.filter(inBlock); }
  function readForMaxes(s) { return !!s && !s.skipped && inBlock(s) && (s.ts || 0) > (state.program.calibBaseTs || 0); } // what recalibrateBlock re-reads
  function newestSessionDate() { let d = null; for (const s of state.sessions) if (!s.skipped && (!d || s.date > d)) d = s.date; return d; } // skipping days is not training: a run of skips is still a layoff
  function lastSession() { for (let i = state.sessions.length - 1; i >= 0; i--) if (!state.sessions[i].skipped) return state.sessions[i]; return null; }
  function plateText(w) {
    const r = E.plateLoad(w, state.settings.barWeight, state.settings.plates);
    if (w <= state.settings.barWeight) return 'Empty bar';
    const counts = {}; r.plates.forEach(p => counts[p] = (counts[p] || 0) + 1);
    const parts = Object.keys(counts).sort((a, b) => b - a).map(p => counts[p] > 1 ? `${p}×${counts[p]}` : `${p}`);
    return (parts.length ? parts.join(' · ') + ' per side' : 'Empty bar') + (r.exact ? '' : ` (${Math.round(r.short * 2 * 100) / 100} lb short)`);
  }
  function platesShort(w) {
    if (w <= state.settings.barWeight) return 'bar';
    const r = E.plateLoad(w, state.settings.barWeight, state.settings.plates), counts = {};
    r.plates.forEach(p => counts[p] = (counts[p] || 0) + 1);
    return Object.keys(counts).sort((a, b) => b - a).map(p => counts[p] > 1 ? `${p}×${counts[p]}` : `${p}`).join('+\u200b'); // breaks only between plates
  }
  // The session preview: one row per exercise. Name and role on the left; sets × reps and the
  // working weight on the right; the RPE, the plates and an opener on small lines underneath.
  const ROLE = { primary: 'Main lift', secondary: 'Second lift', accessory: 'Accessory' };
  // An accessory's reps: from the ones planned today (they climb the range from session to session) to the ones that earn weight.
  function repsAim(e) { const x = e.sets.find(y => y.kind === 'work'), lo = x && x.reps > 0 ? x.reps : e.repRange[0], hi = repsTop(e); return lo < hi ? `${lo}–${hi}` : `${lo}`; }
  // The reps that earn weight: a first weight, or one typed over the plan's, may need more than the plan's range said (engine
  // accessoryProgress). The plan's own weight never does: a deload's lighter one widened 12-17 to 12-18.
  function repsTop(e) { const x = e.sets.find(y => y.kind === 'work'), w = x && x.actualW !== x.w ? x.actualW : null; return e.load === 'bw' ? e.repRange[1] : Math.max(e.repRange[1], E.accTop(w, e.load === 'db' ? state.settings.dbIncrement || 5 : 5, e.repRange[0])); }
  function previewPlan(plan) {
    const lb = (w, e) => `${w}<small>${e.load === 'db' ? ' lb ea' : ' lb'}</small>`;
    const rows = plan.exercises.map(e => {
      const work = e.sets.filter(x => x.kind === 'work' || x.kind === 'backoff'), f = work[0] || e.sets[0];
      const test = e.sets.some(x => x.kind === 'test'), opener = e.sets.find(x => x.kind === 'single');
      let sr, wt; const sub = [];
      if (test) {
        sr = '1 × 1'; wt = 'Max';
        sub.push(`Work up to a single at RPE 9, then ${work.length} × ${f.reps}${f.w ? ` @ ${f.w} lb` : ''}`);
      } else {
        sr = `${work.length} × ${e.repRange ? repsAim(e) : `${f.reps}${work.some(x => x.plus > 0) ? '+' : ''}`}`;
        wt = f.w ? lb(f.w, e) : e.load === 'bw' ? 'bodyweight' : '—';
        if (e.rpeTarget != null && e.pctTM != null) { const lastT = work[work.length - 1].rpeTarget; sub.push(lastT != null && lastT > e.rpeTarget ? `RPE ~${e.rpeTarget} rising to ${lastT}` : `RPE ~${e.rpeTarget}`); }
        if (e.load === 'bar' && f.w) sub.push(f.w <= state.settings.barWeight ? 'empty bar' : `${platesShort(f.w)} per side`);
        if (!f.w && e.needsWeight) sub.push('pick a starting weight in the session');
      }
      const role = `${ROLE[e.role] || 'Accessory'}${e.optional ? ' <span class="pv-tag">optional</span>' : ''}`;
      return `<li class="pv-row${e.role === 'primary' ? ' main' : ''}">
        <span class="pv-name">${esc(e.name)}</span><span class="pv-sr num">${sr}</span>
        <span class="pv-role">${role}</span><span class="pv-w num">${wt}</span>
        ${sub.length ? `<span class="pv-sub">${esc(sub.join(' · '))}</span>` : ''}
        ${opener ? `<span class="pv-sub pv-open">Opener: one single @ ${opener.w} lb${opener.rpeTarget != null ? `, RPE ~${opener.rpeTarget}` : ''}</span>` : ''}
      </li>`;
    }).join('');
    return `<div class="pv-panel"><ol class="pv-list" role="list" aria-label="Exercises">${rows}</ol></div>`;
  }
  // The time the plan asks for, and what the optional slots add if you do them (the budget covers
  // the first; the second is your call, so it is shown apart rather than folded in).
  function planMinutes(plan) { const req = E.estimateMinutes(plan, true); return { req, opt: Math.max(0, plan.estMinutes - req) }; }
  // Your pace: how long your sessions took against the engine's estimate of what you did in them (the sets you ticked,
  // and the warm-ups of every lift you did, ticked or not). The median of the last eight timed sessions once there are
  // four, held to 0.75-1.5 so an odd day or a session left open cannot swing it. It scales times on screen; no rule reads it.
  let paceMemo = null;
  function pace() {
    let mx = 0; for (const s of state.sessions) mx = Math.max(mx, s.savedAt || s.ts || 0);
    const key = state.sessions.length + '|' + mx;
    if (paceMemo && paceMemo.st === state && paceMemo.key === key) return paceMemo.v;
    const r = [];
    for (let i = state.sessions.length - 1; i >= 0 && r.length < 8; i--) {
      const s = state.sessions[i]; if (s.skipped || s.backfill || !(s.durationMin >= 10)) continue;
      const ex = (s.exercises || []).filter(e => !(s.skippedSlots || []).includes(e.slotKey)).map(e => { const worked = (e.sets || []).some(x => x.done && x.kind !== 'warm'); return Object.assign({}, e, { sets: (e.sets || []).filter(x => x.done || (worked && x.kind === 'warm')) }); }).filter(e => e.sets.length);
      const est = ex.length ? E.estimateMinutes({ exercises: ex }) : 0;
      if (est >= 10) r.push(s.durationMin / est);
    }
    let v = 1;
    if (r.length >= 4) { r.sort((a, b) => a - b); v = Math.min(1.5, Math.max(0.75, (r[(r.length - 1) >> 1] + r[r.length >> 1]) / 2)); }
    paceMemo = { st: state, key, v }; return v;
  }
  function previewTime(plan, mode) {
    const t = planMinutes(plan), mine = Math.round(t.req * pace());
    const pills = [`<span class="pv-pill"><b class="num">~${t.req}</b> min lifting</span>`];
    if (Math.abs(mine - t.req) >= 4) pills.push(`<span class="pv-pill quiet">~${mine} at your pace</span>`); // said only when your sessions run 4+ min off the plan's figure
    if (t.opt) pills.push(`<span class="pv-pill quiet">+${t.opt} min optional</span>`);
    if (mode && mode !== 'full') pills.push(`<span class="pv-pill quiet">${esc(E.MODES[mode].label)}</span>`);
    return `<div class="pv-time" role="group" aria-label="Time estimate">${pills.join('')}</div>`;
  }

  // ---------- Foldable cards ----------
  // Every card on Today, Program, History and Settings folds from its header. What you fold stays
  // folded on this device: a display preference, so it lives outside the training data and backups.
  const FOLD_KEY = 'readyset.folds';
  const folds = (() => { try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } })();
  function saveFolds() { try { localStorage.setItem(FOLD_KEY, JSON.stringify(folds)); } catch (e) { /* only a preference */ } }
  function isFolded(id, def) { return Object.prototype.hasOwnProperty.call(folds, id) ? folds[id] === true : !!def; }
  function foldHead(id, title, closed, sum, tag) {
    return `<${tag} class="fold-h"><button class="fold-head" data-action="card-fold" data-id="${id}" aria-expanded="${!closed}"><span class="fold-t">${title}${sum ? `<span class="fold-sum">${sum}</span>` : ''}</span><svg class="fold-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button></${tag}>`;
  }
  // o.closed: folded until you choose otherwise. o.sum: one line shown while folded. o.tools: controls beside the title.
  function foldCard(id, title, body, o) {
    o = o || {}; const closed = isFolded(id, o.closed);
    return `<section class="card fold${closed ? ' closed' : ''}" data-fold="${id}"${o.dom ? ` id="${o.dom}"` : ''}><div class="fold-top">${foldHead(id, title, closed, o.sum, 'h2')}${o.tools || ''}</div><div class="fold-body"${closed ? ' inert' : ''}><div class="fold-inner">${body}</div></div></section>`;
  }
  function setCardFold(sec, closed) {
    sec.classList.toggle('closed', closed); folds[sec.dataset.fold] = closed;
    const b = sec.querySelector('.fold-head'), body = sec.querySelector('.fold-body');
    if (b) b.setAttribute('aria-expanded', String(!closed));
    if (body) { if (closed) body.setAttribute('inert', ''); else body.removeAttribute('inert'); } // folded fields are out of reach of the keyboard's next-field arrows
  }
  const FOLD_ALL = '<div class="fold-all"><button class="btn sm quiet" data-action="fold-tab">Collapse all</button></div>';
  function syncFoldSums(html) { // typed fields skip render(), so the one-line summaries are refreshed on their own
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    tmp.querySelectorAll('[data-fold]').forEach(s => { const fresh = s.querySelector('.fold-sum'), live = document.querySelector(`#main [data-fold="${s.dataset.fold}"] .fold-sum`); if (fresh && live) live.innerHTML = fresh.innerHTML; });
  }
  function syncFoldAll() { const b = document.querySelector('[data-action="fold-tab"]'); if (b) b.textContent = [...document.querySelectorAll('#main [data-fold]')].some(s => !s.classList.contains('closed')) ? 'Collapse all' : 'Expand all'; }

  // ---------- Views ----------
  // The content area between the header and the tab bar is the only thing that scrolls (see
  // styles.css): the tab bar sits outside it, so iOS delivers taps on it even mid-glide.
  function scroller() { return document.getElementById('scroller') || document.scrollingElement || document.documentElement; }
  function scrollToY(y) { const sc = scroller(); sc.scrollTop = Math.max(0, y || 0); }
  let anchor = null; // { sel, fallback, top }: the element a tap came from, held still across a re-render
  let lastRenderDay = '';
  function anchorFor(t, a) {
    let ei, si = null;
    if ((a === 'rpe-pick' || a === 'check-use' || a === 'check-keep' || a === 'check-fix') && ui.sheet) { ei = ui.sheet.ei; si = ui.sheet.si; } // the sheet's answer redraws the row it asked about (a tick there folds the warm-ups above it, C1P6-08)
    else { const ex = t.closest('.ex[data-ei]'); if (!ex) return null; ei = ex.dataset.ei; const row = t.closest('.set[data-si]'); if (row) si = row.dataset.si; }
    const fallback = `.ex[data-ei="${ei}"]`;
    // "Remove sets" and "Done" hold themselves still: the note the mode adds above the sets (and the footer's own
    // reflow) used to move the button 21-48 px, so a second tap at the same place missed it (A15-C2-03).
    const sel = si != null ? `${fallback} .set[data-si="${si}"]` : a === 'edit-sets' ? `${fallback} [data-action="edit-sets"]` : fallback;
    const el = document.querySelector(sel); if (!el) return null;
    const card = document.querySelector(fallback);
    return { sel, fallback, top: el.getBoundingClientRect().top, fallbackTop: card ? card.getBoundingClientRect().top : el.getBoundingClientRect().top };
  }
  function holdAnchor() {
    let el = document.querySelector(anchor.sel), was = anchor.top;
    if (!el) { el = document.querySelector(anchor.fallback); was = anchor.fallbackTop; }
    if (!el) return;
    const sc = scroller(); let dy = el.getBoundingClientRect().top - was;
    if (sc.scrollTop + dy <= -1) { const p = document.createElement('div'); p.id = 'foldpad'; p.style.height = Math.round(-(sc.scrollTop + dy)) + 'px'; $('#main').prepend(p); dy = el.getBoundingClientRect().top - was; } // C1P6-D02 (c): the room the top of the page cannot give back (warm-ups folding above the first work set) is held by a spacer, so the tapped row stays put
    if (Math.abs(dy) >= 1) sc.scrollTop += dy;
  }
  { const sc = document.getElementById('scroller'); if (sc) sc.addEventListener('scroll', () => { const p = document.getElementById('foldpad'); if (!p || !p.nextElementSibling) return; const n = p.nextElementSibling, t = n.getBoundingClientRect().top; p.remove(); const h = t - n.getBoundingClientRect().top; if (sc.scrollTop >= h) sc.scrollTop -= h; else $('#main').prepend(p); }, { passive: true }); } // the spacer goes, unseen, once you have scrolled past it (its height comes off the scroll: the first card's margin moves with it); the next redraw rebuilds #main without it
  // A button worked from a keyboard (or switch control) is rebuilt with #main, and the focus would fall to the page, so
  // the next Tab started from the top (C1P6-03). It goes back to the same control: a button only (a field would raise
  // the iPhone keyboard), the only one with those data attributes and still saying the same, so never to a
  // "tap again" or "Yes, delete" that took its place. A tap on the iPhone focuses no button: nothing changes there.
  const KEY_ATTRS = ['action', 'ei', 'si', 'k', 'v', 'id', 'lift', 'stop', 'edit', 'dir', 'calc', 'p', 'd', 'backfill', 'w', 'mode', 'i', 'sure', 'view'];
  function focusKey(el) {
    if (!el || el.tagName !== 'BUTTON' || !el.getAttribute('data-action')) return null;
    let sel = 'button';
    for (const n of KEY_ATTRS) { const v = el.getAttribute('data-' + n); if (v == null) sel += `:not([data-${n}])`; else if (/["\\\n\]]/.test(v)) return null; else sel += `[data-${n}="${v}"]`; }
    return { sel, text: el.textContent };
  }
  function render() {
    const main = $('#main');
    const lostField = fieldFocused() && main.contains(document.activeElement); // the rebuild removes it: no focusout follows
    const refocus = main.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    if (lostField) resyncSoon();
    if (!state.setupDone) { showChrome(false); $('#pos').textContent = 'Setup'; main.innerHTML = renderSetup(); return; }
    showChrome(true);
    document.querySelectorAll('#tabbar button').forEach(b => { if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const pos = E.positionLabel(state);
    $('#pos').textContent = `${pos.block.name} · ${pos.label}`;
    lastRenderDay = todayISO();
    main.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; }); // their pixels are freed now, not at the next garbage collection
    main.innerHTML = (view === 'today' && !state.current ? renderStorageWarn() : '') + (state.current || ui.checkin ? '' : renderUndo()) + (view === 'settings' ? renderRestoreConfirm() : '') + (view === 'today' ? renderToday() : view === 'program' ? renderProgram() : view === 'history' ? renderHistory() : renderSettings());
    if (view === 'history') drawCharts(); // before the anchor below: an undrawn canvas has a different height
    syncFoldAll(); syncUpdateBar();
    // Keep whatever you just tapped exactly where it was on screen, even when text above it grew,
    // shrank or folded away (iOS Safari has no scroll anchoring of its own).
    if (anchor) { holdAnchor(); anchor = null; }
    if (refocus && !ui.sheet && document.activeElement === document.body) { const l = main.querySelectorAll(refocus.sel); if (l.length === 1 && l[0].textContent === refocus.text && !l[0].disabled) try { l[0].focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  // ---------- Setup wizard ----------
  function draft() {
    if (!ui.draft) {
      const s = state.settings;
      ui.draft = { name: s.name || '', squat: state.lifts.squat.oneRM || '', bench: state.lifts.bench.oneRM || '', deadlift: state.lifts.deadlift.oneRM || '', calc: {}, tmPct: s.tmPct, barWeight: s.barWeight, plates: s.plates.slice(), dbIncrement: s.dbIncrement, days: s.days.slice(), deadliftStyle: s.deadliftStyle, squatStyle: s.squatStyle || 'lowbar', easyWeek: true, includePeak: s.includePeak === true };
    }
    return ui.draft;
  }
  // A blank state while a real program is stored can only mean the first read failed: never build or restore over it.
  function storedProgramMissed() { if (Store.db) return false; try { const v = Store.loadLocal(); return !!(v ? E.sanitizeState(v, { trusted: true }).setupDone : Store.unreadable); } catch (e) { return true; } }
  function asideData() { try { return localStorage.getItem(Store.key + '.unreadable') || ''; } catch (e) { return ''; } }
  // Near the limit iOS gives a site (about 2.6 million characters): say so plainly, with the one thing
  // that keeps the data safe. Nothing frees space on its own; once it is full, saves fail and the
  // save bar takes over. Today only, outside a session, as before: no new reminders.
  function renderStorageWarn() {
    const used = Store.size + asideData().length;
    if (used <= 2e6) return '';
    return `<div class="callout warn row between"><span>ReadySet's storage on this phone is ${Math.round(used / 26214)}% full. Save a backup file so every session is kept; once it is full, new sessions cannot be saved here.</span>${Store.db ? '<button class="btn sm" data-action="export">Copy backup</button>' : '<button class="btn sm" data-action="share-backup">Save backup</button>'}</div>`;
  }
  function renderSetup() {
    const d = draft(), step = ui.setupStep;
    const steps = `<div class="steps">${[0, 1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 0) return `
      <div class="card"><h1>ReadySet</h1>
      <p>A four-day powerlifting program that reads your recovery and adjusts itself. Built on Renaissance Periodization principles.</p>
      <p class="muted small">Setup takes about two minutes.</p>
      ${steps}
      <label class="f">Your name (optional)<input id="d-name" data-draft="name" value="${esc(d.name)}"></label>
      <button class="btn primary block" data-action="setup-next">Start</button>
      ${asideData() ? '<button class="btn block" data-action="recover-aside">Bring back the data set aside after an error</button>' : ''}
      <button class="btn quiet block" data-action="setup-restore">Already have a backup? Restore it</button>
      ${ui.setupRestore ? `<div class="stack">
        ${filePick('Restore from a backup file', 'primary')}
        <label class="f">Or paste backup text<textarea id="import-text" rows="3"></textarea></label><button class="btn" data-action="import">Restore from text</button>
      </div>` : ''}</div>`;
    if (step === 1) return `
      <div class="card"><h2>Current maxes</h2>
      <p class="small muted">Enter a recent 1RM, or tap "from a set" and use a clean set with a rep or two left. Loads run off ${Math.round(d.tmPct * 1000) / 10}% of these, which calibrate from your sets, so a rough, conservative start is fine.</p>
      ${steps}
      ${LIFTS.map(l => `
        <div class="stack">
          <div class="row between"><span class="label" style="font-weight:600">${LIFTNAME[l]} 1RM</span><button class="btn sm quiet" data-action="setup-calc" data-lift="${l}" aria-label="${LIFTNAME[l]} 1RM: ${d.calc[l] ? 'hide the set' : 'work it out from a set'}">${d.calc[l] ? 'hide' : 'from a set'}</button></div>
          <div class="row"><label class="f" style="flex:1"><span class="tiny">lb</span><input id="d-${l}" type="number" inputmode="decimal" aria-label="${LIFTNAME[l]} 1RM in lb" data-draft="${l}" value="${esc(d[l])}" placeholder="e.g. ${{ squat: 315, bench: 225, deadlift: 365 }[l]}"></label></div>
          ${d.calc[l] ? `<div class="row small" style="align-items:flex-end">
            <label class="f" style="flex:1">Weight<input id="c-w-${l}" type="number" inputmode="decimal" data-calc="${l}:w" value="${esc(d.calc[l].w || '')}"></label>
            <label class="f" style="flex:1">Reps<input id="c-r-${l}" type="number" inputmode="numeric" data-calc="${l}:r" value="${esc(d.calc[l].r || '')}"></label>
            <label class="f" style="flex:1">RPE<input id="c-e-${l}" type="number" inputmode="decimal" step="0.5" min="5" max="10" data-calc="${l}:e" value="${esc(d.calc[l].e || '')}" placeholder="8"></label>
            <button class="btn sm" data-action="setup-apply-calc" data-lift="${l}">Use</button></div>` : ''}
        </div>`).join('')}
      <label class="f">Training Max as % of 1RM
        <select id="d-tm" data-draft="tmPct"><option value="0.85" ${d.tmPct == 0.85 ? 'selected' : ''}>85% (very conservative)</option><option value="0.875" ${d.tmPct == 0.875 ? 'selected' : ''}>87.5%</option><option value="0.9" ${d.tmPct == 0.9 ? 'selected' : ''}>90% (recommended)</option><option value="0.925" ${d.tmPct == 0.925 ? 'selected' : ''}>92.5%</option></select></label>
      <div class="grid2">
      <label class="f">Your squat<select id="d-sq" data-draft="squatStyle"><option value="lowbar" ${d.squatStyle === 'lowbar' ? 'selected' : ''}>Low-bar</option><option value="highbar" ${d.squatStyle === 'highbar' ? 'selected' : ''}>High-bar</option></select></label>
      <label class="f">Your deadlift<select id="d-dl" data-draft="deadliftStyle"><option value="conventional" ${d.deadliftStyle === 'conventional' ? 'selected' : ''}>Conventional</option><option value="sumo" ${d.deadliftStyle === 'sumo' ? 'selected' : ''}>Sumo</option></select></label>
      </div>
      <p class="small muted">Your competition lifts. The other bar position appears as a variation.</p>
      <div class="btnrow"><button class="btn" data-action="setup-back">Back</button><button class="btn primary" data-action="setup-next">Next</button></div></div>`;
    if (step === 2) return `
      <div class="card"><h2>Equipment</h2>${steps}
      <label class="f">Bar weight (lb)<input id="d-bar" type="number" inputmode="decimal" data-draft="barWeight" value="${esc(d.barWeight)}"></label>
      <div class="stack"><span class="tiny">Plates you own (per side)</span>
        <div class="chips">${[55, 45, 35, 25, 15, 10, 5, 2.5, 1.25].map(p => `<button data-action="setup-plate" data-p="${p}" aria-pressed="${d.plates.includes(p)}">${p}</button>`).join('')}</div>
        <p class="small muted">Loads round to totals these plates can make (${E.loadStep(d.plates)} lb jumps).</p></div>
      <label class="f">Dumbbell step (lb)<select id="d-dbi" data-draft="dbIncrement"><option value="2.5" ${d.dbIncrement == 2.5 ? 'selected' : ''}>2.5</option><option value="5" ${d.dbIncrement == 5 ? 'selected' : ''}>5</option></select></label>
      <p class="small muted">Assumes a rack, bench, barbell, adjustable dumbbells, belt squat, lat pulldown, low row, leg curl and leg extension. Swap anything later in Program.</p>
      <div class="btnrow"><button class="btn" data-action="setup-back">Back</button><button class="btn primary" data-action="setup-next">Next</button></div></div>`;
    return `
      <div class="card"><h2>Schedule</h2>${steps}
      <div class="stack"><span class="tiny">Training days (pick 4)</span>
        <div class="chips">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<button data-action="setup-day" data-d="${x}" aria-pressed="${d.days.includes(x)}">${x}</button>`).join('')}</div></div>
      <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="d-easy" data-draft="easyWeek" ${d.easyWeek ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Start with one easy week <span class="muted small" style="font-weight:500">(if your last program beat you up)</span></span></label>
      <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="d-peak" data-draft="includePeak" ${d.includePeak ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Include the 3-week Peak &amp; Test block <span class="muted small" style="font-weight:500">(optional: maxes already calibrate every session)</span></span></label>
      <div class="btnrow"><button class="btn" data-action="setup-back">Back</button><button class="btn primary" data-action="setup-finish">Build my program</button></div></div>`;
  }
  // A number typed in the wizard outside what the app keeps is asked again (an empty field takes the default).
  function setupOff(k, lo, hi, what) { const v = draft()[k], n = Number(v); if (v === '' || v == null || (n >= lo && n <= hi)) return false; toast(`Enter ${what} from ${lo} to ${hi}`); return true; }
  function finishSetup() {
    if (storedProgramMissed()) { location.reload(); return; }
    const d = draft();
    const barW = Math.round(Math.min(100, Math.max(5, Number(d.barWeight) || 45)) * 2) / 2;
    const bad = LIFTS.filter(l => !(Number(d[l]) >= barW && Number(d[l]) <= 2000));
    if (bad.length) { toast(`Enter a ${LIFTNAME[bad[0]]} max between ${barW} and 2000 lb`); ui.setupStep = 1; render(); return; }
    if (d.days.length !== 4) { toast('Pick exactly four training days'); render(); return; }
    const s = state.settings;
    s.name = d.name.trim(); s.tmPct = Number(d.tmPct); s.barWeight = barW; s.plates = d.plates.slice().sort((a, b) => b - a);
    s.increment = Math.min(10, E.loadStep(s.plates)); s.dbIncrement = Number(d.dbIncrement); s.days = d.days.slice();
    s.deadliftStyle = d.deadliftStyle; s.squatStyle = d.squatStyle; s.includePeak = !!d.includePeak;
    s.tmPctChosen = s.tmPct;
    for (const l of LIFTS) E.applyTM(state, l, Math.round(Number(d[l]) * 2) / 2);
    state.program.startedAt = todayISO();
    if (d.easyWeek) E.startActiveRest(state, 1);
    state.setupDone = true; state.migratedV2 = true; // a fresh program has nothing to migrate
    addLog(`Program started. 1RMs: squat ${state.lifts.squat.oneRM}, bench ${state.lifts.bench.oneRM}, deadlift ${state.lifts.deadlift.oneRM}. Training maxes at ${Math.round(s.tmPct * 1000) / 10}%.`);
    state = cleanState(state, true); // the same clamps a reload applies, so what you see is what is stored
    ui.draft = null; view = 'today'; save(); render();
  }

  // A deload taken now: in a block's last planned week the block's own deload runs and the next
  // block follows; earlier, a week is inserted and the block resumes; Peak has no deload week, so
  // an easy week stands in.
  const { layoffTier } = window.AppCore; // the layoff rule's tiers and what was already taken: appcore.js
  function layoffHandled(newest) { return window.AppCore.layoffHandled(state.program.layoffHandled, newest); }
  function deloadEffect(ask) {
    const P = state.program, b = E.BLOCKS[P.blockIdx];
    if (!b.deload) return ask ? 'Peak has no deload week: take an easy week (half sets, half loads)? The block resumes afterwards.' : 'Best to take an easy week now (half sets, half loads); the block resumes afterwards.';
    const next = P.week >= b.weeks;
    return ask ? `Deload this week? ${next ? 'The next block follows.' : 'The block resumes afterwards.'}` : `Best to deload now; ${next ? 'the next block follows' : 'the block resumes afterwards'}.`;
  }

  // ---------- Today ----------
  // The mode the sessions still to come this week will most likely run in (Today's preview and the Program week plan).
  function planModeNow(pos) { const P = state.program; return pos.isRest || pos.isDeload || pos.isTest ? 'full' : P.lightRestOfWeek ? 'light' : pushingOn() ? 'trim' : 'full'; }
  // A deload suggestion still unanswered runs the week trimmed, as "Push on" does (A19 C1P5-D02): the simulator behind
  // the deload rules runs every suggestion not taken that way, so an unanswered card must not mean a full week.
  function pushingOn() { const P = state.program; return !!(P.pushOn || P.pendingDeload); }
  function pushWhy() { return state.program.pushOn ? 'while you push on past a deload suggestion' : 'while a deload suggestion waits for your answer'; }
  // Why the last review asked for a deload, in its own words: the report may be dismissed by now, the log keeps the line.
  function deloadWhy() { const l = state.log.find(x => x && /^Fatigue is stacking up \(/.test(x.msg)), m = l && /^Fatigue is stacking up \((.+)\)\. /.exec(l.msg); return m ? `Fatigue is stacking up: ${esc(m[1])}.` : 'Fatigue stacked up in your weekly review (see Program).'; }
  // Days since the last session, when they call for the layoff rule and it has not been answered (0 when they do not).
  function layoffPending() { const newest = newestSessionDate(), gap = newest ? daysBetween(newest, todayISO()) : 0; return window.AppCore.layoffOffer(gap, layoffHandled(newest).tier, E.positionLabel(state)) ? gap : 0; }
  function renderToday() {
    if (state.current) {
      if (state.current.phase === 'lift' || state.current.phase === 'edit') return renderSession();
      if (state.current.phase === 'post') return renderPost();
    }
    // A check-in left open for hours (or since another day) is stale: start a fresh one.
    if (ui.checkin && (Date.now() - (ui.checkin.at || 0) > 3 * 3600000 || ui.checkin.day !== todayISO())) ui.checkin = null;
    if (ui.checkin) return renderCheckin();
    const pos = E.positionLabel(state), P = state.program;
    // The preview shows the session you will most likely get: light for the rest of a two-red week,
    // trimmed while pushing on past a deload suggestion (a deload, easy or test week runs as planned).
    const lightWk = pos.isRest || pos.isDeload || pos.isTest;
    const planMode = planModeNow(pos);
    const plan = E.buildSession(state, planMode);
    const last = lastSession();
    let html = ''; const gapDays = layoffPending();
    if (P.pendingDeload && !lightWk) html += `<div class="card"><h2 class="card-h">Deload suggested</h2><p>${deloadWhy()} ${deloadEffect(false)} Until you choose, sessions run trimmed, as Push on runs them.${state.lastReport && state.lastReport.lines.some(l => /^Volume dial [-+]?\d/.test(l)) ? ' The volume dial has stepped down either way.' : ''}</p><div class="btnrow"><button class="btn primary" data-action="deload-now">${E.BLOCKS[P.blockIdx].deload ? 'Deload this week' : 'Easy week now'}</button><button class="btn" data-action="deload-later">Push on</button></div></div>`;
    const offer = gapDays ? null : offerNow(); if (offer) html += renderOffer(offer);
    if (P.lightRestOfWeek) html += `<div class="callout warn">The rest of this week runs light after two red check-ins. It still counts.</div>`;
    else if (P.pushOn && !lightWk) html += `<div class="callout warn">Pushing on past a deload suggestion: no bonus reps or earned sets, loads 2.5% down. Still heavy? "Deload now" is in Program.</div>`;
    // Coming back after a gap: offer the layoff rule once per gap (the book: ease back in, do not
    // resume where you left off, p.250).
    const gap = gapDays;
    if (gap) {
      const what = gap < 14 ? (pos.isTest ? 'one more heavy week 5% lighter, then the test' : `${P.dayIdx > 0 ? 'this week starts again' : 'the coming week runs'} 5% lighter, earned sets cleared`) /* as layoffAdjust words it: on day 1 nothing is repeated (A19 C1P7-01) */ : gap < 21 ? `restart the ${E.BLOCKS[P.blockIdx].name} block at week 1, maxes 2.5% lower, first week 2.5% lighter` : gap < 42 ? `restart ${E.BLOCKS[P.blockIdx].test ? 'the last Strength block' : `the ${E.BLOCKS[P.blockIdx].name} block`} at week 1, maxes 5% lower, first week 5% lighter` : 'restart at Build week 1, maxes 10% lower (raise them by hand if the weights feel light)';
      html += `<div class="card"><h2 class="card-h">${gap} days since your last session</h2><p>Old loads after a layoff are how people get hurt. The rule for this gap: ${what}.</p>
        <div class="btnrow"><button class="btn primary" data-action="layoff-ease">Ease back in</button><button class="btn" data-action="layoff-skip">Carry on as planned</button></div></div>`;
    }
    if (state.backupOffer && !Store.db && state.settings.backupOffer) html += `<div class="callout row between offer-bar"><span>Back up this session? <span class="muted small">(${backupSizeText()})</span></span><span class="row nowrap" style="gap:6px"><button class="btn sm primary" data-action="share-backup">Save backup</button><button class="btn sm quiet icon" data-action="offer-dismiss" aria-label="Not now">✕</button></span></div>`;
    const heroClosed = isFolded('today-plan');
    html = FOLD_ALL + html;
    // The report of a session finished today goes above the next session's plan: it is what the lifter just earned
    // (C1P7-D01); from the next day the plan leads again and the report waits below it until dismissed.
    const fresh = !!(state.lastReport && last && state.lastReport.sessionId === last.id && last.date === todayISO());
    if (fresh) html += renderReport();
    html += `<section class="card accent hero fold${heroClosed ? ' closed' : ''}" data-fold="today-plan">
      <div class="row between hero-top"><span class="tiny">${pos.isRest ? 'Easy week' : pos.isDeload ? 'Deload week' : pos.isTest ? 'Test week' : `${esc(pos.block.name)} block · ${esc(pos.label)}`}</span><span class="tiny">${fmtDateLong(todayISO())}</span></div>
      ${foldHead('today-plan', esc(plan.dayName), heroClosed, '', 'h1')}
      ${previewTime(plan, planMode)}
      <div class="fold-body"${heroClosed ? ' inert' : ''}><div class="fold-inner">${previewPlan(plan)}${plan.notes.map(n => `<p class="small pv-note">${esc(n)}</p>`).join('')}${plan.energy === 'deficit' && !lightWk ? '<p class="small pv-note">In a deficit: one set fewer on each barbell lift, loads as planned.</p>' : ''}</div></div>
      <button class="btn block cta" data-action="checkin">Check in and start</button>
    </section>
    <div class="row between small hero-after"><button class="btn sm quiet" data-action="skip-session">Skip this session</button>${ui.backfill ? '' : '<button class="btn sm quiet" data-action="backfill-open">Log a past session</button>'}</div>`;
    if (ui.backfill) html += renderBackfill(plan);
    if (!fresh) html += renderReport();

    if (last) {
      const d = daysBetween(last.date, todayISO());
      const when = d === 0 ? 'today' : d === 1 ? 'yesterday' : d > 1 ? `${d} days ago` : 'dated after today'; // a date ahead of this phone's (a time zone crossed): no negative days (C1P7-07)
      html += foldCard('today-last', 'Last session', `<div class="row between"><div><b>${esc(last.dayName)}</b> <span class="muted small">${fmtDate(last.date)} (${when})</span></div>${last.readiness ? `<span class="pill ${last.readiness.color}">Readiness ${last.readiness.score}</span>` : ''}</div>
        <div class="small muted">${last.post ? DIFF[last.post.difficulty] : ''}${last.durationMin ? ` · ${last.durationMin} min` : ''}${last.cardio && last.cardio.min ? ` · bike ${last.cardio.min} min` : ''}${last.mode && last.mode !== 'full' && E.MODES[last.mode] ? ` · ${E.MODES[last.mode].label}` : ''}</div>`, { sum: `${esc(last.dayName)}, ${when}` });
    }
    html += renderWeekBrief();
    return html;
  }
  // What happened after the last session: three lines, the rest on a tap (a week review can run long).
  function renderReport() {
    if (!state.lastReport) return '';
    // What changed leads: a line that only says a count or a max holds goes last, so the three lines shown before
    // "Show all" are what was earned or taken back (a quiet week's review is mostly holds; A19 C1P7-D03).
    const HOLD = /: holding\b|, holding\.|holding to let it settle|recovering well, holding|1RM held\b|: peaking, sets stay|^Maxes calibrate every session, so no reset/;
    const merged = mergeHolds(state.lastReport.lines), lines = merged.filter(l => !HOLD.test(l)).concat(merged.filter(l => HOLD.test(l)));
    const repKey = state.lastReport.title + '|' + state.lastReport.lines.length, many = lines.length > 3 && ui.reportAll !== repKey;
    const foldKey = state.lastReport.title + '|' + state.lastReport.lines.join('\n');
    if (folds._report !== foldKey) { folds._report = foldKey; delete folds['today-report']; saveFolds(); } // a new report always opens
    // Amber for what eases off for fatigue (a cut, a lower max, the dial or TM down, a deload asked for, a stall), green for what was earned.
    const cls = (l) => l.includes('-1 set') || l.includes('easing') || /^Fatigue is stacking up|: flagged \(|^Volume dial -\d|Training Max drops|already at the fewest sets|did not move for two macros/.test(l) || /(\d+(?:\.\d+)?) -> (\d+(?:\.\d+)?)/.test(l) && Number(RegExp.$2) < Number(RegExp.$1) ? 'warn' : l.includes('+1 set') || l.includes('->') || /^A clean block|^Volume dial (back )?up/.test(l) ? 'good' : '';
    return foldCard('today-report', esc(state.lastReport.title), `${(many ? lines.slice(0, 3) : lines).map(l => `<div class="callout ${cls(l)}">${arrows(l)}</div>`).join('')}<div class="row between">${many ? `<button class="btn sm quiet" data-action="report-all">Show all ${lines.length}</button>` : '<span></span>'}<button class="btn sm quiet" data-action="dismiss-report">Dismiss</button></div>`, { sum: lines.length ? arrows(lines[0]) : '' });
  }
  // Logging a session after the fact: the next planned session, dated back, with no check-in or
  // timer. It then goes through exactly the same completion, calibration and review as a live one.
  // A deload, easy or test week runs as planned whatever the check-in says (submitCheckin), so a past
  // session in one is logged as planned too: a test logged as light would lose its result.
  function backfillFixed() { const pos = E.positionLabel(state); return pos.isRest ? 'easy week' : pos.isDeload ? 'deload week' : pos.isTest ? 'test week' : null; }
  function renderBackfill(plan) {
    const b = ui.backfill;
    if (!b) return '';
    const fixed = backfillFixed();
    return `<div class="card"><h2 class="card-h">Log a past session</h2>
      <p class="small muted">Logs <b>${esc(plan.dayName)}</b>, the next planned session, on the date you pick. It counts like any other.</p>
      <div class="${fixed ? 'stack' : 'grid2'}"><label class="f">Date<input id="bf-date" type="date" value="${esc(b.date)}" max="${todayISO()}" min="${backfillMin()}" data-backfill="date"></label>
      ${fixed ? `<p class="small muted">Logged as planned: ${fixed === 'easy week' ? 'an' : 'a'} ${fixed} runs as written.</p>` : `<label class="f">How it was run<select id="bf-mode" data-backfill="mode">${['full', 'trim', 'light'].map(m => `<option value="${m}" ${b.mode === m ? 'selected' : ''}>${E.MODES[m].label}</option>`).join('')}</select></label>`}</div>
      <div class="btnrow"><button class="btn primary" data-action="backfill-start">Open the session</button><button class="btn" data-action="backfill-cancel">Cancel</button></div></div>`;
  }
  // The earliest date a past session can take: the plan runs in order, so not before the newest
  // logged session (or a layoff restart), and not more than 60 days back.
  function backfillMin() {
    const m = new Date(); m.setDate(m.getDate() - 60); let min = todayISO(m);
    const newest = newestSessionDate(); if (newest && newest > min) min = newest;
    const cs = state.program.chronicSince; if (cs) { const c = tsISO(cs); if (c > min) min = c; }
    return min;
  }
  function startBackfill() {
    const b = ui.backfill; if (!b) return;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null, min = backfillMin();
    if (!date || date > todayISO() || date < min) { toast(`Pick a date from ${fmtDate(min)} to today`); return; }
    const mode = !backfillFixed() && E.MODES[b.mode] ? b.mode : 'full';
    ui.backfill = null;
    startSession(mode, { date });
  }
  // This week's working sets for a lift, the days still to come as Today will offer them (light after two reds, trimmed while a deload suggestion stands).
  function weekSets(l) { return E.weeklySetsWith(state, l, { modeAhead: planModeNow(E.positionLabel(state)) }); }
  function renderWeekBrief() {
    const P = state.program, pos = E.positionLabel(state);
    // An easy week or an inserted deload shares the week number with the week around it, so the
    // kind of week has to match as well.
    let done = state.sessions.filter(s => s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx && s.week === P.week && !!s.isRest === !!pos.isRest && !!s.isDeload === !!pos.isDeload && !(P.chronicSince && (s.ts || 0) < P.chronicSince)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    // A two-week easy break runs the same week twice: this week's sessions are those after the last one at or past
    // today's day (the plan runs in order), so the second week does not show the first week's days as done (C1P7-01).
    let cut = -1; done.forEach((s, i) => { if (s.dayIdx >= P.dayIdx) cut = i; }); done = done.slice(cut + 1);
    const dots = E.DAYS.map((d, i) => { const s = done.find(x => x.dayIdx === i); const st = s ? (s.skipped ? 'skipped' : 'done') : i === P.dayIdx ? 'next' : 'to come'; return `<span class="pill ${s ? (s.skipped ? 'skipped' : 'green') : i === P.dayIdx ? 'accent' : ''}" title="${esc(d.name)}: ${st}" aria-label="${esc(d.name)}: ${st}">${DAYSHORT[d.id] || d.id}</span>`; }).join(' ');
    const sets = LIFTS.map(l => `<div class="kpi"><span class="tiny">${LIFTNAME[l]}</span><span class="v num">${weekSets(l)}<small>/ ${E.capFor(state, l)}</small></span></div>`).join('');
    const kcal = weekCardio();
    // This week's check-ins, as the week's review reads them (C1P7-D02): an average under readinessAbs over 3+
    // check-ins counts toward a deload, so the lifter sees it coming, and the line says what the review will do (R1-01).
    // An easy week or an early deload reads its own check-ins (the dots' week): no review reads them, and the paused week's
    // average would stand in for this one (A18 C1P6-01).
    const scored = (pos.isRest || pos.isDeload ? done : sessionsOfWeek()).filter(s => !s.skipped && s.readiness && s.readiness.score != null), D = E.TUNE.deload, RT = E.TUNE.readiness;
    // Rounded down: the review compares the exact average with its integer lines, so 49.7 is under 50 there and must read 49 here (C1P10-01).
    const avg = scored.length ? Math.floor(scored.reduce((a, s) => a + s.readiness.score, 0) / scored.length) : null;
    const hint = avg != null && avg < D.readinessAbs ? readinessHint(avg, scored.length, pos) : '';
    const ready = avg == null ? '' : `<div class="row between small"><span class="muted">Readiness</span><span class="row nowrap" style="gap:6px"><span class="num muted">${scored.length} check-in${scored.length > 1 ? 's' : ''}, average</span><span class="pill ${avg >= RT.green ? 'green' : avg >= RT.yellow ? 'yellow' : 'red'}">${avg}</span></span></div>${hint ? `<p class="small muted">${esc(hint)}</p>` : ''}`;
    const en = E.energyOf(state), eat = `<div class="row between small"><span class="muted">Eating</span><span>${en === 'deficit' ? 'Deficit: fewer sets, loads kept' : en === 'surplus' ? 'Surplus: the plan as written' : 'Maintenance: the plan as written'}</span></div>`;
    return foldCard('today-week', 'This week', `<div class="tiny kpi-cap">Planned working sets / weekly cap</div><div class="grid3">${sets}</div>${eat}${ready}
      ${kcal.min ? `<div class="row between small"><span class="muted">Cardio you logged</span><span class="num"><b>${kcal.min} min</b> · ~${kcal.kcal} kcal, limit about 1,500</span></div>
      <div class="bar"><i style="width:${Math.min(100, kcal.kcal / 15)}%;background:${kcal.kcal > 1500 ? 'var(--warn)' : 'var(--accent)'}"></i></div>` : ''}`, { tools: `<div class="row week-dots" data-action="card-fold" style="gap:4px">${dots}</div>` });
  }
  // What this week's review will do with an average under readinessAbs (engine weeklyReview, "Readiness trend"): it counts
  // only on 3+ check-ins; from week chronicFromWeek, under readinessVeryLow or a second week running under readinessAbs
  // asks for a deload; in the block's last week the planned deload or test week comes next anyway. No review runs in an
  // easy, deload or test week.
  function readinessHint(avg, n, pos) {
    const D = E.TUNE.deload, P = state.program, block = E.BLOCKS[P.blockIdx], lw = (P.readinessLowWeeks || 0) + 1;
    if (pos.isRest || pos.isDeload || pos.isTest) return '';
    let core;
    if (P.week >= block.weeks) core = `under ${D.readinessAbs} in the block's last week: no extra deload, the ${block.test ? 'test' : 'deload'} week comes next.`;
    else if (P.week >= D.chronicFromWeek && avg < D.readinessVeryLow) core = `under ${D.readinessVeryLow}: this week's review asks for a deload.`;
    else if (P.week >= D.chronicFromWeek && lw >= D.readinessWeeks) core = `under ${D.readinessAbs} for ${D.readinessWeeks} weeks running: this week's review asks for a deload.`;
    else core = `under ${D.readinessAbs}: ${Math.min(lw, D.readinessWeeks)} of the ${D.readinessWeeks} weeks running that ask for a deload${P.week >= D.chronicFromWeek ? ` (under ${D.readinessVeryLow}, this week alone does)` : ''}.`;
    const t = (n >= 3 ? '' : 'If it holds over 3+ check-ins, ') + core; return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function extraThisWeek() {
    const t = new Date(), day = (t.getDay() + 6) % 7; const mon = new Date(t); mon.setDate(t.getDate() - day); const monISO = todayISO(mon);
    return (state.extraCardio || []).map((c, i) => ({ c, i })).filter(x => x.c.date >= monISO);
  }
  function weekCardio() {
    const t = new Date(), day = (t.getDay() + 6) % 7; const mon = new Date(t); mon.setDate(t.getDate() - day); const monISO = todayISO(mon);
    let min = 0, kcal = 0;
    for (const s of state.sessions) if (s.date >= monISO && s.cardio && s.cardio.min) { min += s.cardio.min; kcal += s.cardio.kcal || E.cardioKcal(s.cardio.min, state.settings.cardioWatts); }
    for (const c of state.extraCardio || []) if (c.date >= monISO) { min += c.min; kcal += c.kcal; }
    return { min, kcal };
  }

  // ---------- Check-in ----------
  function startCheckin() {
    const last = lastSession();
    ui.checkin = { sleep: 0, energy: 0, motivation: 0, groups: { legs: 0, push: 0, hinge: 0 }, askGroups: !!last && !last.soreness, result: null, choice: null, at: Date.now(), day: todayISO() };
    ui.backfill = null;
    render(); scrollToY(0);
  }
  function renderCheckin() {
    const c = ui.checkin;
    // plain: words only. Soreness runs best-to-worst while the other scales run worst-to-best, so
    // numbers on both would point opposite ways.
    const seg = (key, labels, plain, name) => `<div class="seg${plain ? ' plain' : ''}" role="group" aria-label="${esc(name)}">${labels.map((t, i) => `<button data-action="ci" data-k="${key}" data-v="${i + 1}" aria-pressed="${(key.includes(':') ? c.groups[key.split(':')[1]] : c[key]) === i + 1}">${plain ? `<span>${t}</span>` : `${i + 1}<small>${t}</small>`}</button>`).join('')}</div>`;
    const SORE = ['Fresh', 'Slightly sore', 'Sore', 'Very sore'];
    if (c.result) {
      const r = c.result, pos = E.positionLabel(state);
      const lightWeek = pos.isDeload || pos.isRest || pos.isTest;
      const plan = E.buildSession(state, c.choice || r.mode);
      const explain = pos.isTest ? `Test week: a test stays as planned; readiness is just recorded.${r.color === 'red' ? ' On a red day, testing another day is the better call.' : ''}`
        : lightWeek ? `${pos.isRest ? 'Easy week' : 'Deload week'}: already as light as it gets, so readiness is just recorded.${r.color === 'red' ? ' If you feel wrecked, rest today and keep this session.' : ''}`
        : state.program.lightRestOfWeek ? 'Runs light: the rest of this week is light after two red check-ins.'
        : pushingOn() && r.color !== 'red' ? `Runs trimmed ${pushWhy()}: no bonus reps or earned sets, loads 2.5% down.`
        : r.color === 'green' ? `Loads and sets as planned.${plan.exercises.some(e => e.sets.some(x => x.plus > 0)) ? ' A + on the last set means bonus reps if it still moves well.' : ''}${plan.energy === 'deficit' ? ' In a deficit: one set fewer on each barbell lift, no bonus reps.' : ''}`
        : r.color === 'yellow' ? 'Trimmed: loads 2.5% down, no bonus reps or earned sets. Same reps, same planned sets.'
        : `A light session (fewer sets, lighter loads) clears fatigue better than a day off or grinding through.${pushingOn() ? `${state.program.pushOn ? ' Pushing on this week' : ' A deload suggestion is waiting'}, so the alternative is trimmed, not full.` : ''}`;
      return `<div class="card">
        <div class="row between"><h2>Readiness ${r.score}</h2><span class="pill ${r.color}">${r.color === 'green' ? 'Good to go' : r.color === 'yellow' ? 'So-so' : 'Rough day'}</span></div>
        <p>${explain}</p>
        ${r.color === 'red' && lightWeek ? `<button class="btn block" data-action="ci-rest">Rest today, keep this session for next time</button>` : ''}
        ${r.color === 'red' && !lightWeek ? `<div class="seg wrap">
            <button data-action="ci-choice" data-v="light" aria-pressed="${c.choice === 'light'}">Light session<small>recommended</small></button>
            ${state.program.lightRestOfWeek ? '' : `<button data-action="ci-choice" data-v="${pushingOn() ? 'trim' : 'full'}" aria-pressed="${c.choice === (pushingOn() ? 'trim' : 'full')}">${pushingOn() ? 'Trimmed' : 'As planned'}<small>if it's not fatigue</small></button>`}
          </div>
          <button class="btn block" data-action="ci-rest">Rest today, keep this session for next time</button>` : ''}
        <h3>${esc(plan.dayName)}</h3>${previewTime(plan, c.choice || r.mode)}${previewPlan(plan)}
        <div class="btnrow"><button class="btn" data-action="ci-back">Back</button><button class="btn primary" data-action="start-session" data-mode="${c.choice || r.mode}">Start ${E.MODES[c.choice || r.mode].label.toLowerCase()}</button></div>
      </div>`;
    }
    return `<div class="card">
      <h2>Check in</h2><p class="small muted">Be honest, then trust the plan. ${c.askGroups ? 6 : 4} taps.</p>
      ${c.askGroups ? `<div class="q"><span class="label">How sore are you since the last session?</span>
        ${['legs|Legs', 'push|Chest, shoulders, arms', 'hinge|Lower back, hips, hamstrings'].map(x => { const [k, t] = x.split('|'); return `<span class="tiny">${t}</span>${seg('g:' + k, SORE, true, 'Soreness: ' + t)}`; }).join('')}</div>` :
        `<div class="q"><span class="label">How sore are you overall?</span>${seg('g:legs', SORE, true, 'How sore are you overall?')}</div>`}
      <div class="q"><span class="label">Sleep last night</span>${seg('sleep', ['Awful', 'Poor', 'OK', 'Good', 'Great'], false, 'Sleep last night')}</div>
      <div class="q"><span class="label">Energy and mood</span>${seg('energy', ['Drained', 'Low', 'OK', 'Good', 'Great'], false, 'Energy and mood')}</div>
      <div class="q"><span class="label">Motivation to train</span>${seg('motivation', ['None', 'Low', 'OK', 'Good', 'Fired up'], false, 'Motivation to train')}</div>
      <div class="btnrow"><button class="btn" data-action="ci-cancel">Cancel</button><button class="btn primary" data-action="ci-submit">See today's plan</button></div>
    </div>`;
  }
  function submitCheckin() {
    const c = ui.checkin;
    if (!c.sleep || !c.energy || !c.motivation || !c.groups.legs || (c.askGroups && (!c.groups.push || !c.groups.hinge))) { toast('Answer every question'); return; }
    const soreness = E.sorenessFromGroups(c.groups);
    const r = E.readinessScore({ sleep: c.sleep, energy: c.energy, soreness, motivation: c.motivation });
    r.answers = { sleep: c.sleep, energy: c.energy, motivation: c.motivation, groups: Object.assign({}, c.groups) };
    r.mode = state.program.lightRestOfWeek ? 'light' : r.color === 'green' ? (pushingOn() ? 'trim' : 'full') : r.color === 'yellow' ? 'trim' : 'light';
    const pos = E.positionLabel(state);
    const lightWeek = pos.isDeload || pos.isRest || pos.isTest;
    if (lightWeek) r.mode = 'full';
    c.result = r; c.choice = r.color === 'red' && !lightWeek ? 'light' : null;
    const last = lastSession();
    if (last && c.askGroups) { last.soreness = Object.assign({}, c.groups); touchSession(last); Store.pushSession(last); }
    save(); render(); scrollToY(0); // the readiness score and what it means lead the result: on a short screen the questions' scroll left them above the fold
  }
  // When a session logged after the fact goes on the timeline: appcore.js backTs / editTs.
  function editTs(id, was, date) { return window.AppCore.editTs(state.sessions, state.program, id, was, date, Date.now()); }
  function startSession(mode, back) {
    const c = back ? null : ui.checkin, P = state.program;
    const sess = E.buildSession(state, mode);
    const pos = E.position(state);
    const planNotes = Array.isArray(sess.notes) ? sess.notes : [];
    Object.assign(sess, { id: 's_' + Date.now(), ts: Date.now(), date: todayISO(), phase: 'lift', startedAt: Date.now(), readiness: c ? c.result : null, mesoCount: P.mesoCount, blockIdx: P.blockIdx, dayIdx: P.dayIdx, notes: '', planNotes, skippedSlots: [] });
    if (back) { // it is the next planned session, so it sorts after anything already logged that day (noon is not always later)
      sess.backfill = true; sess.date = back.date; sess.ts = editTs(sess.id, Infinity, back.date);
    }
    if (P.lightRestOfWeek && mode === 'light') sess.forcedLight = true; // live or logged after the fact: a day the two-red rule made light is that one bad week, not chronic fatigue
    if (c && c.result) { delete sess.readiness.mode; }
    sess.exercises.forEach(e => { e.sets.forEach(x => { x.done = false; x.actualReps = null; x.rpe = null; x.actualW = null; }); const w0 = e.sets.find(x => x.kind === 'work'); if (w0 && e.lift) e.plannedW = w0.w; });
    state.current = sess; ui.checkin = null; ui.backfill = null; ui.lastEi = null; ui.openWarm = {}; ui.editSets = {}; ui.lastDeleted = null; ui.todayScroll = 0; ui.quietUntil = performance.now() + 600;
    if (c && c.result && c.result.color === 'red') {
      const redsThisWeek = sessionsOfWeek().filter(s => s.readiness && s.readiness.color === 'red').length + 1;
      if (redsThisWeek >= 2 && !P.lightRestOfWeek && !pos.isDeload && !pos.rest && !pos.isTest && P.dayIdx < 3) { P.lightRestOfWeek = true; sess.setLightRest = true; addLog('Second red check-in: the rest of this week runs light.'); }
    }
    unlockAudio(); keepAwake(); save(); render(); scrollToY(0);
  }
  function restToday() { ui.checkin = null; addLog('Rested instead of training; the session stays queued.'); save(); render(); scrollToY(0); }
  // General undo: snapshot everything a program-level action can change (position, maxes, learned
  // set counts, the report and log) before the action, and offer one Undo until the next session.
  function snapshot(label, extra) {
    state.undo = Object.assign({ label, snap: JSON.stringify({ program: state.program, lifts: state.lifts, learned: state.learned, ratio: state.ratio || {}, acc: state.acc, lastReport: state.lastReport || null, logLen: state.log.length, logHead: state.log.length ? state.log.slice(0, 4) : null, tmPct: state.settings.tmPct }) }, extra || {});
  }
  function undoLast() {
    const u = state.undo; if (!u) { render(); toast('Nothing to undo: a later change replaced it'); return; } // a bar a typed max cleared stays drawn until now (C1P7-02)
    let snap; try { snap = JSON.parse(u.snap); } catch (e) { state.undo = null; save(); render(); return; }
    // The snapshot goes through the same sanitizer as any stored state before it is restored.
    const settings = Object.assign({}, state.settings, Number.isFinite(snap.tmPct) ? { tmPct: snap.tmPct } : {});
    const clean = E.sanitizeState({ settings, lifts: snap.lifts, program: snap.program, learned: snap.learned, ratio: snap.ratio || {}, acc: snap.acc, lastReport: snap.lastReport, setupDone: true }, { trusted: false });
    state.settings.tmPct = clean.settings.tmPct;
    state.program = clean.program; state.lifts = clean.lifts; state.learned = clean.learned; state.lastReport = clean.lastReport;
    if (snap.acc) state.acc = clean.acc;
    if (snap.ratio) state.ratio = clean.ratio; // what the undone action taught a variation's ratio goes with it (a snapshot from before ratios existed leaves them)
    // New lines go on top, so everything above the entry that was on top at the snapshot is the action's. Looked for no higher than
    // it can now be, and as a run of four (a full log of 200 lines does not grow): two edits on one day end with the same line, and the
    // second one's was taken for the first's.
    const h = [].concat(snap.logHead || []), hi = h.length ? state.log.findIndex((x, i) => !(i < state.log.length - snap.logLen) && h.every((y, k) => { const z = state.log[i + k]; return z && z.date === y.date && z.msg === y.msg; })) : -1;
    if (hi >= 0) state.log.splice(0, hi);
    else if (snap.logHead === null) state.log.length = 0;
    else { const logLen = Number.isFinite(snap.logLen) ? Math.max(0, snap.logLen) : state.log.length; state.log.splice(0, Math.max(0, state.log.length - logLen)); }
    let gone = null; // the edited version an Undo of an edit takes away
    if (u.removeSessionId) { const i = state.sessions.findIndex(x => x.id === u.removeSessionId); if (i >= 0) { gone = state.sessions[i]; state.sessions.splice(i, 1); Store.deleteSession(u.removeSessionId); } }
    if (u.restoreSession) { state.sessions.push(u.restoreSession); state.sessions.sort((a, b) => (a.ts || 0) - (b.ts || 0)); if (state.deletedIds) state.deletedIds = window.AppCore.noteLive(state.deletedIds, u.restoreSession.id); Store.pushSession(u.restoreSession); }
    // A delete or an edit re-read the block's other sessions; read them again as they are now, so
    // their per-session records match the maxes that are back. Those stay as the snapshot has them: sessions read by an older
    // version read differently now, and an Undo moved the maxes without a word.
    const rs = u.restoreSession;
    if (rs && (readForMaxes(rs) || readForMaxes(gone))) { const k = JSON.stringify([state.lifts, state.program, state.ratio]); recalibrateBlock(null); [state.lifts, state.program, state.ratio] = JSON.parse(k); }
    state.undo = null;
    save(); render(); toast(`Undone: ${u.label}`);
  }
  function renderUndo() { return state.undo ? `<div class="callout warn row between"><span>${esc(state.undo.label)}.</span><span class="row nowrap" style="gap:6px"><button class="btn sm" data-action="undo">Undo</button><button class="btn sm quiet icon" data-action="undo-dismiss" aria-label="Dismiss the Undo">✕</button></span></div>` : ''; }
  function skipSession() {
    const P = state.program, pos = E.positionLabel(state);
    const s = { id: 's_' + Date.now(), ts: Date.now(), date: todayISO(), skipped: true, dayId: pos.day.id, dayName: pos.day.name, mesoCount: P.mesoCount, blockIdx: P.blockIdx, dayIdx: P.dayIdx, week: P.week, isRest: pos.isRest, isDeload: pos.isDeload, isTest: pos.isTest, exercises: [] };
    snapshot(`Skipped ${pos.day.name}`, { removeSessionId: s.id });
    state.sessions.push(s); Store.pushSession(s);
    addLog(`Skipped ${pos.day.name}.`);
    afterSession(s.id);
    save(); render();
  }

  // ---------- Session ----------
  // Why today runs trimmed or light, said on the session itself: the check-in's result screen is gone once you start.
  function modeWhy(s) {
    if (s.phase === 'edit' || s.isDeload || s.isRest || s.isTest) return '';
    const col = s.readiness && s.readiness.color;
    if (s.mode === 'light') return (s.forcedLight ? 'Light today: the rest of this week runs light after two red check-ins.' : `Light today${col === 'red' ? ' after a rough check-in' : ''}: fewer sets, lighter loads. It clears fatigue better than a day off or grinding through.`) + (s.setLightRest ? ' A second red check-in this week, so the rest of the week runs light too.' : '');
    if (s.mode === 'trim') return `Trimmed today${pushingOn() && col !== 'red' ? ' ' + pushWhy() : col === 'yellow' ? ' after a so-so check-in' : col === 'red' ? ' by your choice on a rough day' : ''}: loads 2.5% down, no bonus reps or earned sets. Same reps, same planned sets.`;
    return '';
  }
  // What you did the last time this exercise came up (deload and easy weeks aside): the numbers to match or beat.
  // The same slot first: bench day used to show the second bench of the day before, light on purpose, as the number to beat.
  function lastTime(s, e) {
    let any = null;
    for (let i = state.sessions.length - 1; i >= 0; i--) {
      const p = state.sessions[i]; if (p.skipped || p.isDeload || p.isRest || p.id === s.id) continue;
      if (any && daysBetween(p.date, any.date) > 28) break;
      const pe = (p.exercises || []).find(x => x.ex === e.ex && x.slotKey === e.slotKey && !(p.skippedSlots || []).includes(x.slotKey)) || (any ? null : (p.exercises || []).find(x => x.ex === e.ex && !(p.skippedSlots || []).includes(x.slotKey)));
      const sets = pe ? (pe.sets || []).filter(x => x.done && x.kind !== 'warm') : [];
      if (!sets.length) continue;
      const groups = [];
      for (const x of sets) { const w = x.actualW != null ? x.actualW : x.w, r = x.actualReps != null ? x.actualReps : x.reps, g = groups[groups.length - 1]; if (g && g.w === w) g.reps.push(r); else groups.push({ w, reps: [r] }); }
      const text = `Last time, ${fmtDate(p.date)}${p.mode === 'light' ? ' (light)' : ''}: ${groups.map(g => `${g.w != null ? g.w + '\u00a0×\u00a0' : ''}${g.reps.join(', ')}`).join(' · ')}`;
      if (pe.slotKey === e.slotKey) return text;
      any = { date: p.date, text };
    }
    return any ? any.text : '';
  }
  // The next set to do in an exercise: the first one not ticked. Warm-ups left unticked stop counting once a work set
  // of the exercise is ticked: nobody warms up after the work sets (sessionComplete and the rest bar read them the same
  // way), so they no longer hold the marker of the next set, the fold of a finished exercise or their own fold.
  function nextOpen(e) { const past = e.sets.some(x => x.kind !== 'warm' && x.done); return e.sets.findIndex(x => !x.done && !(past && x.kind === 'warm')); }
  function renderSession() {
    const s = state.current;
    const doneSets = s.exercises.reduce((n, e) => n + (s.skippedSlots.includes(e.slotKey) ? 0 : e.sets.filter(x => x.done && x.kind !== 'warm').length), 0);
    const totalSets = s.exercises.reduce((n, e) => n + (s.skippedSlots.includes(e.slotKey) ? 0 : e.sets.filter(x => x.kind !== 'warm').length), 0);
    const editing = s.phase === 'edit';
    // What is left, in minutes: the sets not yet ticked at the engine's own estimate, at your pace. It moves only when a set does.
    const left = editing || s.backfill ? null : E.minutesLeft(s);
    const leftTxt = !left ? '' : left.req > 0 ? `<span class="small muted num">~${Math.max(1, Math.round(left.req * pace()))} min left</span>` : left.opt > 0 ? '<span class="small muted">optional left</span>' : '';
    let html = `<div class="row between"><div><h2>${editing ? 'Editing: ' : ''}${esc(s.dayName)}</h2><div class="small muted">${esc(s.blockName)}${(wk => wk === s.blockName ? '' : ' · ' + wk)(s.isDeload ? 'Deload' : s.isRest ? 'Easy week' : s.isTest ? 'Test week' : 'Week ' + s.week)} · ${E.MODES[s.mode].label}${s.readiness ? ` · readiness ${s.readiness.score}` : ''}${s.backfill ? ` · logged for ${fmtDate(s.date)}` : ''}</div></div><span class="sess-prog"><span class="pill">${doneSets}/${totalSets} sets</span>${leftTxt}</span></div>`;
    if (!editing && !s.backfill && s.date < todayISO()) html += `<div class="callout warn">Started ${fmtDateLong(s.date)} and still open. Finish or discard it; it stays dated ${fmtDate(s.date)}.</div>`;
    if (editing) html += `<div class="card"><label class="f">Date<input id="edit-date" type="date" value="${esc(s.editDate || s.date)}" max="${todayISO()}" data-edit="date"></label>
      <div class="q"><span class="label">Overall, that session was</span><div class="seg wrap">${[1, 2, 3, 4].map(v => `<button data-action="post-diff" data-v="${v}" aria-pressed="${!!s.post && s.post.difficulty === v}">${DIFF[v]}</button>`).join('')}</div></div>
      <p class="small muted">Retype, tick or untick any set. Saving re-reads the block's maxes if this session is in the current block.</p></div>`;
    for (const n of (Array.isArray(s.planNotes) ? s.planNotes : []).concat(modeWhy(s) || [])) html += `<div class="callout">${esc(n)}</div>`;
    const noted = editing ? null : state.sessions.reduce((m, p) => (!p.skipped && p.dayIdx === s.dayIdx && p.id !== s.id && (p.ts || 0) < (s.ts || 0) ? p : m), null);
    if (noted && noted.notes && noted.notes.trim()) html += `<div class="callout"><span class="small muted">Your note, ${fmtDate(noted.date)}:</span> ${esc(noted.notes.trim())}</div>`;
    // The exercise you are on: the one you last ticked while it has sets left, else the first
    // unfinished one. Its next set is highlighted; finished exercises above fold to one line.
    const live = (e) => !s.skippedSlots.includes(e.slotKey) && nextOpen(e) >= 0;
    const lastEi = ui.lastEi != null ? ui.lastEi : (Number.isInteger(s.lastEi) ? s.lastEi : null);
    const cur = lastEi != null && s.exercises[lastEi] && live(s.exercises[lastEi]) ? lastEi : s.exercises.findIndex(live);
    // Folding: you can fold or unfold any exercise (remembered for the session); left alone, an
    // exercise folds itself once every set is done and you have moved on to another one.
    const folded = (e, ei) => e.fold === 'closed' || (e.fold !== 'open' && !editing && e.sets.length > 0 && nextOpen(e) < 0 && ei !== lastEi);
    const shown = s.exercises.filter(e => !s.skippedSlots.includes(e.slotKey));
    const anyOpen = s.exercises.some((e, ei) => !s.skippedSlots.includes(e.slotKey) && !folded(e, ei));
    if (shown.length > 1) html += `<div class="row between session-tools"><span class="small muted">Swipe a set left to delete it.</span><button class="btn sm quiet" data-action="fold-all" data-v="${anyOpen ? 'closed' : 'open'}">${anyOpen ? 'Collapse all' : 'Expand all'}</button></div>`;
    const setText = (x) => `${x.actualW != null ? x.actualW : (x.w != null ? x.w : 'bw')}×${x.actualReps != null ? x.actualReps : x.reps}${x.rpe != null ? '@' + x.rpe : ''}`;
    s.exercises.forEach((e, ei) => {
      const skipped = s.skippedSlots.includes(e.slotKey);
      if (!skipped && folded(e, ei)) {
        const work = e.sets.filter(x => x.kind !== 'warm'), doneWork = work.filter(x => x.done);
        const allDone = nextOpen(e) < 0;
        const next = e.sets.find(x => !x.done && x.kind !== 'warm');
        const nextW = next ? (next.actualW != null ? next.actualW : next.w) : null;
        const sub = allDone ? (doneWork.map(setText).join(', ') || 'done')
          : `${doneWork.length}/${work.length} sets done${next ? ` · next ${nextW != null ? nextW + '×' : ''}${next.reps}` : ''}`;
        html += `<section class="ex collapsed${allDone ? '' : ' todo'}" data-ei="${ei}"><button class="ex-sum" data-action="ex-fold" data-ei="${ei}" data-v="open" aria-expanded="false" aria-label="Show ${esc(e.name)}">
          <span class="tick" aria-hidden="true">${allDone ? '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>' : `<span class="num">${doneWork.length}</span>`}</span>
          <span class="sum-main"><b>${esc(e.name)}</b><span class="small muted num">${sub}</span></span><span class="chev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></button></section>`;
        return;
      }
      const first = e.sets.find(x => x.kind === 'work' || x.kind === 'test') || e.sets[0];
      const nextSet = e.sets.find(x => !x.done && x.kind !== 'warm' && (x.actualW != null || x.w != null));
      const nextW = nextSet ? (nextSet.actualW != null ? nextSet.actualW : nextSet.w) : null;
      const swaps = editing ? [] : E.swapOptions(state, e.slotKey).filter(x => x !== e.ex);
      html += `<section class="ex" data-ei="${ei}">
        <div class="ex-head"><div><div class="name">${esc(e.name)}</div>
          <div class="meta">${exMeta(s, e)}</div>${(lt => lt ? `<div class="meta num">${esc(lt)}</div>` : '')(editing ? '' : lastTime(s, e))}</div>
          <div class="ex-tools">${skipped ? `<button class="btn sm quiet" data-action="toggle-skip" data-ei="${ei}" aria-label="Undo skip: ${esc(e.name)}">Undo skip</button>` : ''}${skipped ? '' : `<button class="fold-btn" data-action="ex-fold" data-ei="${ei}" data-v="closed" aria-expanded="true" aria-label="Fold ${esc(e.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>`}</div></div>
        ${e.cue ? `<div class="ex-note">${esc(e.cue)}</div>` : ''}${e.note ? `<div class="ex-note">${esc(e.note)}</div>` : ''}
        ${e.adjNote && !editing ? `<div class="ex-note adj">${esc(e.adjNote)}</div>` : ''}
        ${!skipped && !editing && (e.hitFloor && e.sets.some(x => x.kind === 'work' && !x.done)) ? `<div class="ex-note"><button class="btn sm" data-action="cut-sets" data-ei="${ei}" aria-label="Cut the remaining sets: ${esc(e.name)}">Cut the remaining sets</button></div>` : ''}
        ${!skipped && e.cut ? `<div class="ex-note"><button class="btn sm quiet" data-action="restore-sets" data-ei="${ei}" aria-label="Restore ${e.cut} cut set${e.cut > 1 ? 's' : ''}: ${esc(e.name)}">Restore ${e.cut} cut set${e.cut > 1 ? 's' : ''}</button></div>` : ''}
        ${skipped ? '' : renderSets(e, ei, ei === cur && !editing ? nextOpen(e) : -1)}
        ${skipped ? '' : `<div class="ex-foot">
          ${e.load === 'bar' && nextW ? `<span class="plates">Next work set <b>${nextW}</b> = ${esc(plateText(nextW))}</span>` : e.load === 'bar' && first && first.w ? `<span class="plates">All work sets done</span>` : e.needsWeight ? `<span class="small muted">${esc(e.startHint || 'Enter a working weight')}</span>` : '<span></span>'}
          <span class="foot-tools">${ui.lastDeleted && ui.lastDeleted.sid === s.id && ui.lastDeleted.ei === ei ? `<button class="btn sm primary" data-action="undo-del" data-ei="${ei}" aria-label="Undo delete: ${esc(e.name)}">Undo delete</button>` : ''}${e.optional && !(ui.editSets && ui.editSets[ei]) ? `<button class="btn sm quiet" data-action="toggle-skip" data-ei="${ei}" aria-label="Skip ${esc(e.name)}">Skip</button>` : ''}${swaps.length && !(ui.editSets && ui.editSets[ei]) ? `<select class="btn sm" data-action="swap" data-ei="${ei}" aria-label="Swap ${esc(e.name)}"><option value="">Swap…</option>${swaps.map(x => `<option value="${x}">${esc(E.exerciseName(state, x))}</option>`).join('')}</select>` : ''}<button class="btn sm ${ui.editSets && ui.editSets[ei] ? 'primary' : ''}" data-action="edit-sets" data-ei="${ei}" aria-label="${ui.editSets && ui.editSets[ei] ? 'Done removing sets' : 'Remove sets'}: ${esc(e.name)}">${ui.editSets && ui.editSets[ei] ? 'Done' : 'Remove sets'}</button></span>
        </div>`}
        ${!skipped && e.load === 'bar' && first && first.w && !s.isTest && e.role !== 'accessory' && !e.sets.some(x => x.kind === 'warm') ? `<details class="warm"><summary class="tiny" aria-label="Warm-up ramp: ${esc(e.name)}">Warm-up ramp</summary>${rampSteps(e, first)}</details>` : ''}
      </section>`;
    });
    if (editing) return html + `<div class="card"><label class="f">Notes<textarea id="sess-notes" data-action="notes" rows="2" maxlength="1000" placeholder="Anything worth remembering">${esc(s.notes)}</textarea></label>
      <button class="btn primary block" data-action="edit-save">Save changes</button>
      ${ui.confirm === 'cancel-edit' ? `<div class="callout warn">Throw away the changes you made here? <div class="btnrow" style="margin-top:8px"><button class="btn sm danger" data-action="edit-cancel-confirm">Discard changes</button><button class="btn sm" data-action="confirm-cancel">Keep editing</button></div></div>` : ''}
      <button class="btn quiet block" data-action="edit-cancel">Cancel editing</button></div>`;
    if (sessionComplete(s)) html += `<div class="callout good">Every set is logged. Check your numbers, then tap Finish lifting.</div>`;
    html += `<div class="card"><label class="f">Notes<textarea id="sess-notes" data-action="notes" rows="2" maxlength="1000" placeholder="Anything worth remembering">${esc(s.notes)}</textarea></label>
      <button class="btn primary block" data-action="finish-lifting">Finish lifting</button>
      ${ui.confirm === 'finish' ? `<div class="callout warn">${totalSets - doneSets === 1 ? '1 set is' : `${totalSets - doneSets} sets are`} not ticked. Finish anyway? <div class="btnrow" style="margin-top:8px"><button class="btn sm primary" data-action="finish-confirm">Yes, finish</button><button class="btn sm" data-action="confirm-cancel">Keep going</button></div></div>` : ''}
      <button class="btn quiet block" data-action="abandon">Discard this session</button>
      ${ui.confirm === 'abandon' ? `<div class="callout bad">Throw away everything logged today? <div class="btnrow" style="margin-top:8px"><button class="btn sm danger" data-action="abandon-confirm">Discard</button><button class="btn sm" data-action="confirm-cancel">Keep</button></div></div>` : ''}
    </div>`;
    return html;
  }
  // The line under an exercise's name: its role, load, effort, and for an accessory the reps to aim for and the ones that add weight.
  function exMeta(s, e) { return `${e.role === 'primary' ? 'Main lift' : e.role === 'secondary' ? 'Second lift' : 'Accessory'}${e.optional ? ' · optional' : ''}${e.pctTM != null ? ` · ${pctLabel(e)}` : ''}${e.rpeTarget != null && !s.isTest ? ` · aim RPE ${e.rpeTarget}${lastAim(e) > e.rpeTarget ? ` rising to ${lastAim(e)}` : ''}${e.rpeTarget < 6 ? ', easy' : ''}` : ''}${e.repRange ? ` · ${repsAim(e)} reps${e.needsWeight || e.load === 'bw' || s.mode === 'light' || s.isDeload || s.isRest || s.isTest ? '' : `; all at ${repsTop(e)} adds weight`}` : ''}`; }
  // The reps a tick logs when none are typed (markDone): on a rep range the ones typed on the set before, else the plan's.
  function repsTyped(e, si) { return e.repRange ? e.sets.slice(0, si).reverse().find(y => y.done && y.actualReps != null && !y.autoReps && y.kind === e.sets[si].kind) : null; }
  // a ticked set with its reps cleared reads as planned
  function repsShown(e, si) { const x = e.sets[si], prev = x.done ? null : repsTyped(e, si); return prev ? String(prev.actualReps) : `${x.reps}${x.plus && !x.done ? '+' : ''}`; }
  function renderSets(e, ei, nextSi) {
    const s = state.current;
    // Once the first working set is ticked the warm-ups fold into one row, ticked or not (they are over either way).
    const warm = e.sets.filter(x => x.kind === 'warm'), warmTicked = warm.every(x => x.done);
    const editingSets = !!(ui.editSets && ui.editSets[ei]);
    const canFold = !editingSets && s.phase !== 'edit' && warm.length > 0 && e.sets.some(x => x.kind !== 'warm' && x.done);
    const foldWarm = canFold && !(ui.openWarm && ui.openWarm[ei]);
    // Shown again on a tap, and folded again the same way (the row stays where it was).
    const warmRow = canFold ? `<button class="set warm-sum" data-action="${foldWarm ? 'warm-open' : 'warm-close'}" data-ei="${ei}" aria-expanded="${!foldWarm}" aria-label="${foldWarm ? 'Show' : 'Hide'} ${warm.length} warm-up set${warm.length > 1 ? 's' : ''}: ${esc(e.name)}"><span class="n${warmTicked ? '' : ' open'}">W</span><span class="small muted">Warm-up${warmTicked ? ' done' : ''} · ${warm.length} set${warm.length > 1 ? 's' : ''}, up to ${Math.max(...warm.map(x => (x.actualW != null ? x.actualW : x.w) || 0))}</span><span class="small muted">${foldWarm ? 'Show' : 'Hide'}</span></button>` : '';
    const editHint = editingSets ? `<div class="ex-note">Tap × on a set you skipped. It then counts as a set not done.</div>` : '';
    return `${editHint}<div class="sets">${warmRow}${e.sets.map((x, si) => {
      if (foldWarm && x.kind === 'warm') return '';
      const w = x.actualW != null ? x.actualW : x.w;
      const reps = x.actualReps != null ? x.actualReps : '';
      const kind = x.kind === 'warm' ? 'warm-up' : x.kind === 'single' ? 'opener' : x.kind === 'test' ? (x.open ? 'top single' : 'single') : x.ind ? 'bonus reps' : '';
      const said = setLabel(e, si), repsPh = repsShown(e, si);
      return `<div class="set${x.done ? ' done' : ''}${x.kind === 'warm' ? ' is-warm' : ''}${si === nextSi ? ' next' : ''}" data-si="${si}"><button class="swipe-del" data-action="del-set" data-ei="${ei}" data-si="${si}" tabindex="-1" aria-label="Delete this set: ${esc(e.name)}, ${said}">Delete</button>
        <span class="n">${x.kind === 'warm' ? 'W' : x.kind === 'single' ? 'O' : si + 1 - e.sets.filter((y, j) => j < si && (y.kind === 'warm' || y.kind === 'single')).length}</span>
        <div class="field"><input id="w-${ei}-${si}" type="number" inputmode="decimal" step="${e.load === 'db' ? state.settings.dbIncrement : e.load === 'bw' ? 1 : 2.5}" data-set="w" data-ei="${ei}" data-si="${si}" aria-label="${esc(e.name)}, ${said} weight" value="${w == null ? '' : w}" placeholder="${e.load === 'bw' ? 'bw' : '—'}"><span class="u">${e.load === 'bar' && w != null ? esc(platesShort(w)) : e.load === 'bw' ? 'added lb' : e.load === 'db' ? 'lb each' : 'lb'}</span></div>
        <div class="field"><input id="r-${ei}-${si}" type="number" inputmode="numeric" data-set="r" data-ei="${ei}" data-si="${si}" aria-label="${esc(e.name)}, ${said} reps" value="${reps}" placeholder="${repsPh}"><span class="u">${kind ? `<span class="kind">${kind}</span>` : `reps`}</span></div>
        ${x.kind === 'warm' ? '<span></span>' : `<button class="rpe ${x.rpe == null ? 'empty' : ''}" data-action="rpe" data-ei="${ei}" data-si="${si}" aria-label="${x.rpe == null ? 'RPE not set' : `RPE ${x.rpe}`}: ${esc(e.name)}, ${said}">${x.rpe == null ? (x.rpeTarget != null ? `~${x.rpeTarget}` : 'RPE') : x.rpe}</button>`}
        ${editingSets ? `<button class="del" data-action="del-set" data-ei="${ei}" data-si="${si}" aria-label="Delete this set: ${esc(e.name)}, ${said}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : `<button class="ok" data-action="done" data-ei="${ei}" data-si="${si}" aria-label="${x.done ? 'Undo set' : 'Set done'}: ${esc(e.name)}, ${said}"><svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg></button>`}
      </div>`;
    }).join('')}</div>`;
  }
  // The warm-up ramp (warm-ups off) leads to the weight on the first work set: the one typed or corrected there, else the plan's.
  function rampSteps(e, first) { return E.warmups(first.actualW > 0 ? first.actualW : first.w, state.settings.barWeight, state.settings.increment, e.role, state.settings.plates).map(w => `<span class="num">${w.w} × ${w.reps}</span>`).join(''); }
  // Clamp what the set fields accept: a slip of the thumb must not become evidence.
  // Typed weights and reps, and the typo check: appcore.js.
  const { cleanW, cleanReps } = window.AppCore;
  function oddEntry(e, x, w, r) { return window.AppCore.oddEntry(state, e, x, w, r); }
  function openCheck(ei, si, odd, then) {
    applyPendingType();
    ui.sheet = { kind: 'check', ei, si, odd, then }; ui.quietUntil = performance.now() + 400; // the tap that left the field must not answer it
    renderSheet();
    const b = document.querySelector('.sheet .btn.primary'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  function setField(ei, si, which, val, fromTyping) {
    const e = state.current && state.current.exercises[ei], x = e && e.sets[si];
    if (!x) return;
    const before = e.sets.length;
    const v = val === '' || val == null ? null : (which === 'w' ? cleanW(val) : cleanReps(val));
    // A likely typo is kept as typed but goes nowhere until you answer the check.
    if (v != null) {
      const odd = oddEntry(e, x, which === 'w' ? v : null, which === 'r' ? v : null);
      if (odd && fromTyping) { if (which === 'w') plateNote(ei, si, e, null); return; } // still typing: it waits in the field, unsaved and unused, until the tick, leaving the field or any other tap asks (A15-R2-01, A15-R3-01); the plates under it no longer describe the stored weight (A15-R3-04)
      if (odd) { odd.typed = String(val); openCheck(ei, si, odd, 'none'); return; } // nothing is stored until you answer; closing the check leaves the old value
    }
    if (which === 'w') {
      const shown = x.actualW != null ? x.actualW : x.w;
      delete x.autoW;
      x.actualW = v;
      if (!x.done) { x.manualW = v != null && (!!x.manualW || v !== shown); delete x.carriedFrom; if (e.needsWeight && v != null) e.needsWeight = false; }
      // On leaving the field (not while typing) a working weight carries to the later undone work
      // sets you have not typed into yourself. They remember where it came from, so editing this set
      // again, ticked or not, updates them too, and clearing it releases them. A weight typed on a later undone set takes them over; the
      // record of a ticked set corrected does not: it says what was lifted, not what comes next. Warm-ups and test
      // attempts change one at a time.
      if (!fromTyping && x.kind === 'work') e.sets.forEach((y, j) => {
        if (j <= si || y.done || y.kind !== 'work') return;
        if (y.carriedFrom === si || !x.done && (!y.manualW || v != null && y.carriedFrom != null && y.carriedFrom < si)) { y.actualW = v; y.manualW = v != null && (v !== y.w || (!x.done && !!x.manualW)); if (y.manualW) y.carriedFrom = si; else delete y.carriedFrom; if (v != null && x.okW === v) y.okW = v; } // a weight you confirmed is not asked about again on every set; the plan's own number typed over a corrected one is yours too, and carries (A18 C1P5-01)
      });
    } else { x.actualReps = v; delete x.autoReps; }
    // A field edit re-aims the remaining sets but never cuts them: the fatigue stop waits for a
    // tick or an RPE, so the tap that follows a blur always lands where you aimed it.
    if (!fromTyping || x.done) { recalcExercise(ei, true, fromTyping, true); relabelRest(); } // sets that come back name this exercise again (A15-R3-03)
    save();
    if (e.sets.length !== before) { render(); return; } // sets came back (a corrected reading undid a cut)
    if (!fromTyping) patchExercise(ei);
    if (which === 'w') plateNote(ei, si, e, v);
  }
  // The plates under a weight field: those of the weight in it, or plain "lb".
  function plateNote(ei, si, e, v) { const u = $(`#w-${ei}-${si}`); if (u && u.nextElementSibling && e.load === 'bar') u.nextElementSibling.textContent = v != null ? platesShort(v) : 'lb'; }
  // Refresh one exercise's inputs, plate readouts, note and footer in place (no rebuild), so the
  // tap that follows a blur is never swallowed.
  function patchExercise(ei) {
    const s = state.current, e = s.exercises[ei]; if (!e) return;
    e.sets.forEach((x, si) => {
      const w = x.actualW != null ? x.actualW : x.w;
      const inp = $(`#w-${ei}-${si}`);
      if (inp && document.activeElement !== inp) { const v = w == null ? '' : String(w); if (inp.value !== v) inp.value = v; if (inp.nextElementSibling && e.load === 'bar') inp.nextElementSibling.textContent = w != null ? platesShort(w) : 'lb'; }
      const rin = $(`#r-${ei}-${si}`);
      if (rin && document.activeElement !== rin) { const v = x.actualReps != null ? String(x.actualReps) : ''; if (rin.value !== v) rin.value = v; }
      // reps corrected on a ticked set: the next one's tick logs those
      const ph = repsShown(e, si); if (rin && rin.getAttribute('placeholder') !== ph) rin.setAttribute('placeholder', ph);
    });
    const sec = document.querySelector(`.ex[data-ei="${ei}"]`); if (!sec) return;
    // another weight on an accessory: other reps earn the next one
    const mt = sec.querySelector('.ex-head .meta'), m = exMeta(s, e); if (mt && mt.textContent !== m) mt.textContent = m;
    const note = sec.querySelector('.ex-note.adj'); if (note) note.textContent = e.adjNote || ''; else if (e.adjNote && s.phase !== 'edit') { /* an edit is a record: the live session's "next sets" note does not apply */ const d = document.createElement('div'); d.className = 'ex-note adj'; d.textContent = e.adjNote; const head = sec.querySelector('.ex-head'); head && head.insertAdjacentElement('afterend', d); }
    const nextSet = e.sets.find(x => !x.done && x.kind !== 'warm' && (x.actualW != null || x.w != null));
    const nextW = nextSet ? (nextSet.actualW != null ? nextSet.actualW : nextSet.w) : null;
    const ramp = sec.querySelector('details.warm'), first = e.sets.find(x => x.kind === 'work' || x.kind === 'test') || e.sets[0];
    if (ramp && first && first.w) { const h = rampSteps(e, first), sum = ramp.querySelector('summary'); if (sum && ramp.dataset.steps !== h) { ramp.dataset.steps = h; while (sum.nextSibling) sum.nextSibling.remove(); const tmp = document.createElement('div'); tmp.innerHTML = h; while (tmp.firstChild) ramp.appendChild(tmp.firstChild); } }
    const foot = sec.querySelector('.plates'); if (foot && e.load === 'bar') foot.innerHTML = nextW ? `Next work set <b>${nextW}</b> = ${esc(plateText(nextW))}` : 'All work sets done';
  }
  // Every set of every exercise you are doing is ticked (skipped exercises do not count).
  function sessionComplete(s) {
    return !!s && s.phase === 'lift' && s.exercises.every(e => s.skippedSlots.includes(e.slotKey) || e.sets.every(x => x.done || x.kind === 'warm'));
  }
  // After any change to the sets: when nothing is left to lift, there is nothing to rest for.
  function afterSetChange() { if (sessionComplete(state.current)) { stopTimer(); if (ui.confirm === 'finish') ui.confirm = null; } else relabelRest(); }
  // What the rest bar names: this exercise while it has a set left, else the next one you are doing. Warm-ups left
  // unticked do not count as left, as for sessionComplete (nobody warms up after the work sets).
  function restLabel(sc, ei) {
    const left = y => !y.done && y.kind !== 'warm', e = sc.exercises[ei]; if (e.sets.some(left) && !sc.skippedSlots.includes(e.slotKey)) return e.name; // skipped after its set started the rest: the next exercise (C1P6-02)
    const open = j => !sc.skippedSlots.includes(sc.exercises[j].slotKey) && sc.exercises[j].sets.some(left);
    const order = sc.exercises.map((n, k) => k).filter(k => k !== ei), k = order.find(j => j > ei && open(j)), k2 = k != null ? k : order.find(open);
    return k2 != null ? sc.exercises[k2].name : e.name;
  }
  // A fatigue stop, "Cut the remaining sets", a deleted set or Restore changed what is left of the exercise the rest
  // came from: the running rest names what comes next (the bar and the notification). Its length is unchanged (A15-R2-04).
  function relabelRest() {
    const sc = state.current, t = state.timer; if (!sc || !t || !ui.timer) return;
    const ei = sc.exercises.findIndex(e => e.sets.some(x => x.timerSrc)); if (ei < 0) return;
    const label = restLabel(sc, ei); if (label === t.label) return;
    t.label = label; armSw(); tickTimer();
  }
  function markDone(ei, si) {
    const e = state.current.exercises[ei], x = e.sets[si];
    const wEl = $(`#w-${ei}-${si}`), rEl = $(`#r-${ei}-${si}`);
    if ((wEl && wEl.validity && wEl.validity.badInput) || (rEl && rEl.validity && rEl.validity.badInput)) { toast('Use digits and one decimal point'); return false; }
    const was = { actualW: x.actualW, autoW: x.autoW, actualReps: x.actualReps, autoReps: x.autoReps }; // put back if the typo check stops the tick
    const putBack = () => { for (const k in was) { if (was[k] === undefined) delete x[k]; else x[k] = was[k]; } };
    if (wEl && wEl.value !== '') { const v = cleanW(wEl.value); if (v !== x.actualW) delete x.autoW; x.actualW = v; }
    else if (x.actualW == null && x.w != null) { x.actualW = x.w; x.autoW = true; }
    if (rEl && rEl.value !== '') { const v = cleanReps(rEl.value); if (v !== x.actualReps) delete x.autoReps; x.actualReps = v; }
    else if (x.actualReps == null) {
      // A rep range: take the reps you typed on the set before, rather than the bottom of the range.
      const prev = repsTyped(e, si);
      x.actualReps = prev ? prev.actualReps : x.reps; x.autoReps = true;
    }
    if (x.actualW == null && e.load !== 'bw') { putBack(); toast('Enter the weight first'); wEl && wEl.focus(); return false; } // the reps read from the field were never checked, so they are not kept either (C1P6-01)
    const odd = oddEntry(e, x, x.actualW, x.actualReps);
    if (odd) { // nothing is stored until you answer (as when the field is left): the tick's own fill-ins are put back (A15-C2-06), and the typing path never stored the slip (A15-R2-01), so a save on the way out cannot write it
      const f = odd.field === 'w' ? wEl : rEl; if (f && f.value !== '') odd.typed = f.value;
      putBack();
      openCheck(ei, si, odd, 'tick'); return false;
    }
    x.done = true; x.doneAt = Date.now();
    if (state.current.backfill || state.current.phase === 'edit') return true; // nothing to rest for
    if (sessionComplete(state.current)) { stopTimer(); return true; } // the last set: lifting is over
    const label = restLabel(state.current, ei);
    if (x.kind === 'warm') { const lastWarm = !e.sets.slice(si + 1).some(y => y.kind === 'warm'); startTimer(lastWarm ? Math.min(120, e.rest) : 60, label, x); }
    else startTimer(e.rest, label, x);
    return true;
  }
  function toggleDone(ei, si) {
    const e = state.current && state.current.exercises[ei], x = e && e.sets[si];
    if (!x) { render(); return; }
    if (x.done) {
      // Unticking undoes the tick: its rating, and the weight or reps it filled in for you, go too,
      // so ticking it again asks again.
      x.done = false; x.rpe = null; delete x.doneAt;
      if (x.autoReps) { x.actualReps = null; delete x.autoReps; }
      if (x.autoW) { x.actualW = null; delete x.autoW; }
      if (x.timerSrc) stopTimer();
      recalcExercise(ei, true, false, true); afterSetChange(); save(); render(); return; // re-aimed, and cut sets put back if the stop no longer holds, never cut: a stop pending from a field edit waits for a tick or an RPE, so an untick never takes the set it unticks with the rest (R2-02)
    }
    applyPendingType();
    if (!markDone(ei, si)) return;
    recalcExercise(ei);
    afterSetChange();
    save(); render();
    // A main-lift set is logged (and its rest started) at once; then you are asked how hard it was.
    const si2 = e.sets.indexOf(x); // a fatigue stop may have moved it
    if (x.done && si2 >= 0 && x.kind !== 'warm' && e.lift && (e.pctTM != null || x.kind === 'test') && x.rpe == null) { ui.sheet = { ei, si: si2, fromTick: true, resting: !!(ui.timer && !ui.timer.fired) }; ui.quietUntil = performance.now() + 350; renderSheet(); } // the sheet opens under the finger: a second tap already on its way must not rate the set (A15-R1-01)
  }
  // In-session autoregulation. Every done working set with an RPE (or a miss) is evidence of
  // today's strength; the rep-max table turns that into the weight that would land the planned
  // reps at the target RPE, and the remaining sets are set to it. Re-run from scratch on ANY edit
  // (tick, untick, RPE change, weight or rep change), so changing your mind is always honoured.
  // Sets you typed a weight into yourself are left alone. Deload, easy and test weeks are exempt.
  // typing: true while a field is still being typed into; the stop rule waits for the final value.
  // noCut: anything but a tick or a rating (a field edit, an untick, a delete and its Undo, Restore, a
  // rebase); it may re-aim and put cut sets back, never cut.
  // Back-dated and edited sessions are records of what was lifted: nothing is re-aimed.
  // The last work set's target, when the plan expects effort to climb set by set.
  function lastAim(e) { return e.sets.reduce((m, x) => (x.kind === 'work' && x.rpeTarget != null && x.rpeTarget > m ? x.rpeTarget : m), 0); }
  function reaims(s, e) { return !!(s && e && e.lift && e.pctTM != null && !s.isDeload && !s.isRest && !s.isTest && s.phase !== 'edit' && !s.backfill); }
  function recalcExercise(ei, quiet, typing, noCut) {
    const s = state.current, e = s && s.exercises[ei];
    if (!reaims(s, e)) return;
    const work = e.sets.filter(x => x.kind === 'work');
    const plan = work[0] || (e.autoCut > 0 ? cutPlan(e) : null); // a missed opener cut them all (C1P1-01)
    if (!plan) return;
    if (e.plannedW == null) e.plannedW = plan.w;
    const evidence = [];
    // The opener single (Strength week 3) is evidence too, read against its own RPE target. Once it is done, the first
    // triple is no cold first set: it counts in full, and a triple still two over its aim can stop the exercise.
    const openerDone = e.sets.some(x => x.kind === 'single' && x.done);
    e.sets.filter(x => x.kind === 'single' || x.kind === 'work').forEach(x => {
      if (!x.done) return;
      let reps = x.actualReps != null ? x.actualReps : x.reps;
      let rpe = x.rpe; if (rpe == null && reps < x.reps) rpe = 10;
      const w = x.actualW != null ? x.actualW : x.w;
      const zero = reps === 0; // a set that did not go up at all: the strongest miss there is
      if (zero) { reps = 1; rpe = 10; }
      if (rpe == null || !w || !reps) return;
      evidence.push({ w, reps, rpe, first: x === work[0] && !openerDone, missed: E.missedSet(x), target: x.rpeTarget != null ? x.rpeTarget : null, rise: x.kind === 'work' ? (x.rise || 0) : 0, planned: x.reps, asPlanned: x.rpe === x.rpeTarget && reps === x.reps && w === (x.kind === 'work' ? e.plannedW : E.loadRound(state, state.lifts[e.lift].tm * E.multOf(state, e.ex) * x.pct)), at: x.doneAt || 0 }); // short at RPE 8.5 or below: stopped short, read by its reps and RPE like any set
    });
    const C = E.TUNE.correction, peak = !!(E.BLOCKS[s.blockIdx] && E.BLOCKS[s.blockIdx].test), up = peak ? C.ceilPeak : s.mode === 'light' ? C.ceilLight : C.ceil;
    const r = E.liftCorrection(evidence, e.plannedW, plan.reps, e.rpeTarget, { down: C.floor, up, inc: state.settings.increment, held: !e.overruled }); // a light session is not pushed up: it exists to cut fatigue
    const missedAny = evidence.some(x => x.missed);
    // The fatigue stop cut sets on a reading that has since been corrected (a typo fixed, an RPE
    // changed, the set unticked): the sets come back on their own.
    if (!(r && r.stop) && !typing) {
      if (e.autoCut > 0) { putBackCut(e, e.autoCut); e.autoCut = 0; if (!quiet) toast(`${e.name}: the cut sets are back`); }
      e.autoStopped = false; // also when you had put the sets back yourself: the stop is over, so the next bad set can call one, and the week's review does not count this exercise as cut
    }
    const target = r ? E.correctedLoad(state, r.w, e.plannedW, up) : e.plannedW;
    const shown = e.sets.find(x => x.kind === 'work' && !x.done && !x.manualW), before = shown ? (shown.actualW != null ? shown.actualW : shown.w) : (e.target || e.plannedW); // what the next set showed until now: after a cut is undone that is the plan's weight, not the aim of the reading that cut it
    let changed = 0;
    e.sets.forEach(x => {
      if (x.kind !== 'work' || x.done || x.manualW) return;
      const cur = x.actualW != null ? x.actualW : x.w;
      if (target !== cur) { x.actualW = target === x.w ? null : target; changed++; }
    });
    e.target = target; e.est = r ? Math.round(r.est) : null; e.hitFloor = !!(r && (r.hitFloor || missedAny));
    // The stop rule (a miss, a set still 2+ over target after a correction, or the
    // floor): the remaining sets come off automatically, once; "Restore" puts them back if you know better.
    let removed = 0;
    if (r && r.stop && !e.autoStopped && !typing && !noCut) {
      const keep = e.sets.filter(x => x.done || x.kind !== 'work'); removed = e.sets.length - keep.length;
      if (removed > 0) { e.autoStopped = true; e.autoCut = removed; e.cut = (e.cut || 0) + removed; cutOff.set(e, e.sets.filter(x => !keep.includes(x)).map(y => ({ y, from: e.sets[y.carriedFrom] }))); e.sets = keep; }
    }
    e.adjNote = adjNoteFor(e, r, target, evidence, missedAny, up);
    if (removed > 0) { if (!quiet) toast(`${e.name}: fatigue stop, remaining sets cut`); return removed; }
    if (changed && !quiet && target !== before) toast(`${e.name}: remaining sets ${target > before ? 'up' : 'down'} to ${target} lb`);
    return changed;
  }
  // The note under an exercise's name: what the correction read and what it did to the sets still to lift. It names
  // only what is so: no "next sets" once none are left, the reason when the fatigue stop cut them (a cut you made is
  // yours), and a weight you typed staying as typed (audit 17, C1P5).
  function adjNoteFor(e, r, target, evidence, missedAny, up) {
    const note = adjNoteText(e, r, target, evidence, missedAny, up), bonus = e.sets.reduce((n, x) => n + (x.done && x.plus > 0 && x.actualReps > x.reps ? x.actualReps - x.reps : 0), 0); // reps over the plan on a "+" set
    return note && bonus ? `${bonus} bonus rep${bonus > 1 ? 's' : ''} taken. ${note}` : note;
  }
  function adjNoteText(e, r, target, evidence, missedAny, up) {
    if (!r) return null;
    const estTxt = evidence.some(x => x.rpe >= 6.5); // sets further from failure than that cannot say what a max is
    const est = estTxt ? `Estimate ~${e.est}` : '', d = target / e.plannedW - 1, pct = `${d > 0 ? '+' : ''}${(d * 100).toFixed(1)}%`;
    const open = e.sets.filter(x => x.kind === 'work' && !x.done), plural = (n, one, many) => n === 1 ? one : many;
    if (!open.length && e.cut > 0) {
      if (!(e.autoCut > 0)) return `${est ? est + '. ' : ''}${e.cut} set${e.cut > 1 ? 's' : ''} cut by you.`;
      const last = evidence[evidence.length - 1], aim = last && (last.target != null ? last.target : e.rpeTarget);
      const why = r.why === 'miss' ? 'reps were missed' : r.why === 'over' && last ? `the last set was RPE ${last.rpe} against an aim of ${aim}` : `today's reading is under the floor (${Math.round(E.TUNE.correction.floor * 100)}% of the plan)`;
      return `${est ? est + '. ' : ''}Fatigue stop: ${why}, so ${plural(e.autoCut, 'the last set is', `the last ${e.autoCut} sets are`)} cut. Restore below if you know better.`;
    }
    if (Math.abs(d) < 0.005) {
      // The weight holds, but "on target" is said only when the sets read that way: sets clearly easier than planned
      // that the cap (or a light or Peak session, which never goes up) keeps at the plan's weight say so.
      const easier = r.ideal > e.plannedW * 1.02 && open.length > 0;
      if (easier) return `Easier than planned${estTxt ? ` (estimate ~${e.est})` : ''}: the weight stays, ${up > 1 ? `since the next plate step would pass the +${((up - 1) * 100).toFixed(1)}% cap` : 'as this session does not go up'}.`;
      if (r.ideal < e.plannedW * 0.98 && open.length > 0) return `Harder than planned${estTxt ? ` (estimate ~${e.est})` : ''}: the weight stays, since your plates have no step that small. Stop a rep early if you need to.`;
      return estTxt ? `On target (estimate ~${e.est}).` : 'On target.';
    }
    if (!open.length) return est ? `${est}.${missedAny ? ' Reps were missed.' : ''}` : missedAny ? 'Reps were missed.' : null;
    if (open.every(x => x.manualW)) return `${est ? est + ': the' : 'The'} plan's aim for the next sets is ${target} (${pct}); ${plural(open.length, 'yours keeps the weight', 'yours keep the weight')} you typed.`;
    return `${est ? `${est}: next` : 'Next'} sets ${d > 0 ? 'up' : 'down'} to ${target} (${pct}).${r.hitFloor ? " Today's floor." : missedAny ? ' Reps were missed.' : ''}`;
  }
  // Settings changed a max mid-session: rebase every undone set of that lift on the new TM.
  // A max, TM %, bar or plate change mid-session: each main lift's sets not lifted yet are rewritten
  // (appcore.js rebaseExercise), then re-aimed.
  // why: the toast, which names what changed (a max, the Training Max %, or the bar and plates).
  function rebaseSession(why) {
    const s = state.current; if (!s || s.phase !== 'lift') return;
    let n = 0; const now = planNow(s);
    for (let ei = 0; ei < s.exercises.length; ei++) {
      const e = s.exercises[ei]; let r = window.AppCore.rebaseExercise(state, e, s.isTest, now.find(x => x.slotKey === e.slotKey));
      if (!r && e.cut > 0 && e.lift && !e.sets.some(x => x.kind === 'work')) { const p = cutPlan(e, true); if (p && p.w !== e.plannedW) { e.plannedW = p.w; r = { moved: 0, rebuilt: false }; } } // every work set was cut (a missed opener): the sets Restore brings back aim from the new plan (C1P6-04)
      if (!r) continue;
      n += r.moved;
      if (r.rebuilt) { // the set list changed under the open sheet and the delete Undo
        if (ui.lastDeleted && ui.lastDeleted.ei === ei) ui.lastDeleted = null;
        if (ui.sheet && ui.sheet.ei === ei) { ui.sheet = null; renderSheet(); }
      }
      const off = cutOff.get(e); cutOff.delete(e); // a changed max is no corrected reading: sets it brings back take the aim, as Restore's do, not the typed weight that was too hard
      recalcExercise(ei, true, false, true); // re-aimed (and cut sets put back if the stop no longer holds), never cut: the fatigue stop waits for the next set you log, not a Settings change
      if (off && e.autoCut > 0) cutOff.set(e, off);
    }
    relabelRest(); // cut sets that came back name their exercise again (A15-R3-03)
    if (n) toast(why || 'Remaining sets rebased to the new max');
  }
  function deleteSet(ei, si) {
    const s = state.current; if (!s) return;
    const e = s.exercises[ei]; if (!e || !e.sets[si]) return;
    applyPendingType();
    const x = e.sets[si];
    if (x.kind !== 'warm' && e.sets.filter(y => y.kind !== 'warm').length <= 1) { toast('Keep at least one working set'); return; }
    e.sets.splice(si, 1); if (x.kind !== 'warm') { e.del = (e.del || 0) + 1; retarget(e); } // a working set taken out is a set not done: it holds an accessory's weight and a clean block, as a cut does
    const released = [];
    e.sets.forEach(y => { if (y.carriedFrom != null) { if (y.carriedFrom === si) { released.push({ y, w: y.actualW, m: !!y.manualW, done: y.done }); delete y.carriedFrom; if (!y.done) { y.manualW = false; y.actualW = null; } } else if (y.carriedFrom > si) y.carriedFrom--; } });
    if (x.timerSrc) { stopTimer(); delete x.timerSrc; }
    if (ui.editSets) delete ui.editSets[ei]; // one deletion, then the ticks come back
    ui.quietUntil = performance.now() + 700; // the next set's tick now sits where the × was: a second tap on its way must not log it (A15-C2-01)
    ui.lastDeleted = { sid: s.id, ei, si, set: x, released }; ui.lastEi = ei; s.lastEi = ei;
    if (ui.sheet && ui.sheet.ei === ei) { ui.sheet = null; renderSheet(); }
    toast(`${x.kind === 'warm' ? 'Warm-up' : 'Set'} removed. Undo is under ${e.name}.`);
    if (x.kind !== 'warm') recalcExercise(ei, true, false, true); // re-aimed, never cut: a stop pending from a field edit waits for a tick or an RPE, so deleting one set never takes others with it (C2P4-01)
    afterSetChange();
    save(); render();
  }
  function undoDeleteSet(ei) {
    const s = state.current, u = ui.lastDeleted;
    if (!s || !u || u.sid !== s.id || u.ei !== ei || !s.exercises[ei]) return;
    const e = s.exercises[ei], at = Math.min(u.si, e.sets.length);
    e.sets.forEach(y => { if (y.carriedFrom != null && y.carriedFrom >= at) y.carriedFrom++; });
    e.sets.splice(at, 0, u.set); if (u.set.kind !== 'warm' && e.del > 0) e.del -= 1; if (u.set.kind !== 'warm') retarget(e);
    for (const r of u.released || []) if (e.sets.includes(r.y) && !r.y.done) { r.y.actualW = r.w; r.y.manualW = r.m; r.y.carriedFrom = at; }
    ui.lastDeleted = null; ui.lastEi = ei; s.lastEi = ei;
    if (u.set.kind !== 'warm') recalcExercise(ei, true, false, true); // as for the delete: never cut (C2P4-01)
    relabelRest(); save(); render(); toast('Set restored');
  }
  function cutSets(ei) {
    const s = state.current, e = s.exercises[ei];
    const keep = e.sets.filter(x => x.done || x.kind !== 'work');
    const removed = e.sets.length - keep.length;
    if (!removed) return;
    e.cut = (e.cut || 0) + removed; e.sets = keep; e.autoCut = 0; // cut by you: they stay cut
    e.adjNote = `${removed} set${removed > 1 ? 's' : ''} cut by you.`;
    afterSetChange();
    save(); render();
  }
  // The plan's work set, for cut sets that come back when none is left to copy (a missed opener cut them all, C1P1-01).
  // fresh: the plan's weight as it is now (a max changed since), not the one the session opened with.
  // The open session as the plan would write it now, under the mode and the Eating setting it opened with.
  // An edit reads the plan of the session's own day, not of the day the program stands on now.
  function planNow(s) { const P = state.program; return E.buildSession(Object.assign({}, state, { settings: Object.assign({}, state.settings, { energy: s.energy || '' }) }, s.phase === 'edit' ? { program: Object.assign({}, P, { blockIdx: s.blockIdx, week: s.week, dayIdx: s.dayIdx, special: null, easeBack: 0, layoffPct: 0 }) } : {}), s.mode).exercises; }
  function cutPlan(e, fresh) {
    const s = state.current, now = s ? planNow(s).filter(x => x.slotKey === e.slotKey) : [], f = now.find(x => x.ex === e.ex) || (s && s.phase === 'edit' ? now[0] : null);
    const x = f && f.sets.find(y => y.kind === 'work');
    return x ? { w: e.plannedW != null && !fresh ? e.plannedW : x.w, reps: x.reps, pct: x.pct } : null;
  }
  // count: the stop's own sets, taken back because its reading was corrected. One whose weight you typed comes back as typed, at the
  // weight the set it was carried from has now; not once that set is deleted (deleteSet releases the sets that carry it). cutOff holds
  // each exercise's until a reload.
  const cutOff = new WeakMap();
  function putBackCut(e, count) {
    const n = Math.min(e.cut || 0, count != null ? count : e.cut || 0); if (!(n > 0)) return;
    const last = e.sets.filter(x => x.kind === 'work').slice(-1)[0] || cutPlan(e), c = count && cutOff.get(e), kept = c && c.length === n ? c : [];
    for (let i = 0; i < n; i++) {
      const k = kept[i], at = k && k.from ? e.sets.indexOf(k.from) : -1, y = k && k.y.manualW && (!k.from || at >= 0) ? k.y : null;
      if (y && k.from) { y.carriedFrom = at; const v = k.from.actualW; if (v !== y.actualW) { y.actualW = v; y.manualW = v != null && v !== y.w; if (!y.manualW) delete y.carriedFrom; } } // as setField carries it: the plan's own number is the plan's again
      e.sets.push(y || { w: last ? last.w : e.plannedW, reps: last ? last.reps : 5, pct: last ? last.pct : null, kind: 'work', rpeTarget: e.rpeTarget, done: false, actualReps: null, rpe: null, actualW: null });
    }
    e.cut = (e.cut || 0) - n; retarget(e);
  }
  // Effort is expected to climb from set to set (engine: TUNE.sustain), and each work set carries the rise it is read
  // against. After a set is removed or put back, each one's rise follows where it now stands, and the sets not
  // lifted yet take the matching target. Sessions planned before the rise existed are left as they were, unless
  // sets are restored in an open one.
  function retarget(e) {
    const work = e.sets.filter(x => x.kind === 'work');
    const s = state.current, peak = !!(s && E.BLOCKS[s.blockIdx] && E.BLOCKS[s.blockIdx].test); // the Peak block's sets carry no rise (engine: buildSession)
    if (!e.lift || e.pctTM == null || e.rpeTarget == null || !(work.some(x => x.rise > 0) || (reaims(s, e) && !peak))) return;
    // Every planned set is there again: each one not lifted yet is the plan's own, its bonus reps and exact target included.
    const f = reaims(s, e) && !(e.del > 0 || e.cut > 0) ? planNow(s).find(x => x.slotKey === e.slotKey && x.ex === e.ex) : null, fw = f ? f.sets.filter(x => x.kind === 'work') : [];
    if (fw.length && fw.length === work.length && fw[0].w === e.plannedW && f.rpeTarget === e.rpeTarget && fw.every((y, i) => y.reps === work[i].reps)) {
      const had = work.some(x => x.done && x.ind); // the bonus set is already lifted (sets ticked out of order): no second one
      work.forEach((x, i) => { const y = fw[i]; if (y.rise > 0) x.rise = y.rise; else delete x.rise; if (!x.done) { x.rpeTarget = y.rpeTarget; x.ind = !had && !!y.ind; x.plus = had ? 0 : y.plus || 0; } });
      return;
    }
    work.forEach((x, i) => {
      const t = Math.min(10, Math.max(5, Math.round((e.rpeTarget + E.setRise(x.reps, e.rest) * i) * 2 + 1e-9) / 2)), r = t - e.rpeTarget; // the step between the targets as shown, as the engine stores it
      if (r > 0) x.rise = r; else delete x.rise;
      if (!x.done) x.rpeTarget = t;
    });
  }
  function restoreSets(ei) {
    const s = state.current, e = s.exercises[ei];
    if (!(e.cut > 0)) return;
    if (e.autoStopped) e.overruled = true; // from here the floor may step down (engine: caps.held)
    putBackCut(e); e.autoCut = 0; recalcExercise(ei, true, false, true); relabelRest(); save(); render(); // re-aimed, never cut: a stop still pending from a field edit used to cut them again on this same tap, so Restore did nothing (C2P4-01)
  }
  function openRpe(ei, si) {
    // iOS keeps a field focused (and its keyboard over the sheet) when a button is tapped: leave it
    // first, as a desktop click does. A set field has been left and committed by then (heldSlip, leaveField, A15-AR-03),
    // and a typo check that opened takes the tap.
    if (fieldFocused()) { try { document.activeElement.blur(); } catch (e) { /* ignore */ } resyncSoon(); }
    if (ui.sheet && ui.sheet.kind === 'check') return;
    if (!state.current || !state.current.exercises[ei] || !state.current.exercises[ei].sets[si]) return;
    ui.sheet = { ei, si }; renderSheet();
  }
  function setLabel(e, si) { const x = e.sets[si]; return x.kind === 'warm' ? `warm-up ${e.sets.filter((y, j) => j <= si && y.kind === 'warm').length}` : x.kind === 'single' ? 'opener' : x.open ? 'top single' : `set ${si + 1 - e.sets.filter((y, j) => j < si && (y.kind === 'warm' || y.kind === 'single')).length}`; }
  // Focus (A14-C2-10): a sheet takes the focus when it opens and gives it back when it closes, so a
  // keyboard or VoiceOver user is not left on the row behind the dialog. Never scrolls the page.
  let sheetOpen = false, sheetBack = null;
  function renderSheet() {
    const before = sheetOpen;
    drawSheet();
    sheetOpen = !!document.querySelector('#overlay .sheet');
    if (sheetOpen && !before) sheetOpened(); else if (!sheetOpen && before) sheetClosed();
  }
  function focusQuiet(el) { if (el && el.isConnected) try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  // Where the focus goes back to: the button that opened the sheet, or, when the screen was drawn
  // again (or Safari never focused the button), the same control on that set's row. A typo check
  // returns to the row's tick button, not to the field: focusing a field would raise the iPhone keyboard.
  function sheetOpened() {
    const a = document.activeElement, sh = ui.sheet || {}, row = `[data-ei="${sh.ei}"][data-si="${sh.si}"]`;
    sheetBack = { el: a && a.tagName === 'BUTTON' && !a.closest('#overlay') ? a : null, sel: sh.kind !== 'check' && !sh.fromTick ? `#main button[data-action="rpe"]${row}` : `#main button[data-action="done"]${row}` };
    const sheet = document.querySelector('#overlay .sheet');
    focusQuiet(sheet && (sheet.querySelector('.btn.primary') || sheet.querySelector('.rpegrid [aria-pressed="true"]') || sheet.querySelector('.rpegrid .target') || sheet.querySelector('.rpegrid button')));
  }
  // While a sheet is open Tab stays inside it: past its last button the focus went to the set fields behind the
  // backdrop, where Enter or typing acted on a page the sheet covers (C1P6-04). Not `inert` on the page: that would
  // blur a focused set field and run the leave-field path.
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Tab') return;
    const sheet = document.querySelector('#overlay .sheet'); if (!sheet) return;
    const f = [...sheet.querySelectorAll('button, input, select, textarea')].filter(x => !x.disabled); if (!f.length) return;
    const a = document.activeElement, first = f[0], last = f[f.length - 1];
    const to = !sheet.contains(a) ? (ev.shiftKey ? last : first) : ev.shiftKey && a === first ? last : !ev.shiftKey && a === last ? first : null;
    if (to) { ev.preventDefault(); focusQuiet(to); }
  });
  function sheetClosed() {
    const back = sheetBack; sheetBack = null; if (!back) return;
    queueMicrotask(() => { // after the handler that closed it has drawn the screen again
      if (sheetOpen) return; // another sheet opened meanwhile: it has the focus
      const a = document.activeElement; if (a && a !== document.body && a.isConnected) return; // the focus went somewhere on purpose ("Fix it": the field)
      focusQuiet(back.el && back.el.isConnected ? back.el : document.querySelector(back.sel));
    });
  }
  // What a rating does in this session: nothing is re-aimed or read in a deload or easy week, nor from a test week's other sets.
  function rpeUse(x) { const s = state.current; return x.kind === 'test' ? 'helps set your new max' : s.isDeload || s.isRest || s.isTest ? 'is only noted in a week like this' : s.backfill || s.phase === 'edit' ? 'feeds your max' : 'adjusts the next sets and feeds your max'; }
  function drawSheet() {
    const ov = $('#overlay');
    if (!ui.sheet || !state.current) { ov.innerHTML = ''; return; }
    const { ei, si } = ui.sheet, e = state.current.exercises[ei], x = e && e.sets[si];
    if (!x) { ui.sheet = null; ov.innerHTML = ''; return; }
    if (ui.sheet.kind === 'check') {
      const o = ui.sheet.odd;
      // "Use" the plan's weight on a set not yet lifted puts it back on the plan as corrected today
      // (check-use below), so the button names that weight, not the plan's original one.
      const useW = o.field === 'w' && o.use != null && !o.carried && !x.done && x.kind === 'work' && o.use === x.w && reaims(state.current, e) && e.target > 0 ? e.target : o.use; // a carried weight is put back as carried (check-use), even when it is the plan's number
      ov.innerHTML = `<div class="sheet-bg" data-action="sheet-close"><div class="sheet" data-stop="1" role="dialog" aria-modal="true" aria-labelledby="sheet-h">
        <h2 id="sheet-h">Check this ${o.field === 'w' ? 'weight' : 'number'}</h2>
        <p>${esc(e.name)} · ${setLabel(e, si)}: ${esc(o.msg)} A typo?</p>
        <p class="small muted">Until you answer, it does not move your next sets or your maxes.</p>
        <div class="btnrow">${o.use != null ? `<button class="btn primary" data-action="check-use">Use ${useW}${o.field === 'w' ? ' lb' : ' reps'}</button>` : `<button class="btn primary" data-action="check-fix">Fix it</button>`}<button class="btn" data-action="check-keep">Keep ${o.v}</button></div>
      </div></div>`;
      return;
    }
    const opts = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
    const tips = { 4: '6+ left', 5: '5 left', 6: '4 left', 7: '3 left', 8: '2 left', 9: '1 left', 10: 'max' };
    ov.innerHTML = `<div class="sheet-bg" data-action="sheet-close"><div class="sheet" data-stop="1" role="dialog" aria-modal="true" aria-labelledby="sheet-h">
      <div class="row between"><h2 id="sheet-h">${ui.sheet.fromTick ? 'Logged. How hard was it?' : 'How hard was that set?'}</h2><button class="btn sm quiet" data-action="sheet-close">${ui.sheet.fromTick ? 'Skip' : 'Close'}</button></div>
      ${ui.sheet.fromTick ? `<p class="small">Logged${ui.sheet.resting ? ', rest running' : ''}. An RPE ${rpeUse(x)}. Optional.</p>` : ''}
      <p class="small muted">${esc(e.name)} · ${setLabel(e, si)}${x.rpeTarget != null ? ` · planned about RPE ${x.rpeTarget}` : ''}. RPE 8 means two clean reps were left.</p>
      <div class="rpegrid">${opts.map(v => `<button class="${v === x.rpeTarget ? 'target' : ''}" data-action="rpe-pick" data-v="${v}" aria-pressed="${v === x.rpe}">${v}<small>${tips[v] || ''}</small></button>`).join('')}${ui.sheet.fromTick ? `<button data-action="rpe-pick" data-v="skip">—<small>skip</small></button>` : `<button data-action="rpe-pick" data-v="">—<small>clear</small></button>`}</div>
    </div></div>`;
  }
  // The variations whose load comes from the lifter's own sets and not the table's share of the main lift (engine: TUNE.ratio).
  function ratioNote() {
    const rows = Object.keys(state.ratio || {}).filter(k => E.EX[k] && E.EX[k].tm).map(k => { const now = Math.round(E.multOf(state, k) * 100), tab = Math.round(E.EX[k].mult * 100); return now === tab ? '' : `${esc(E.exerciseName(state, k))} ${now}% of your ${E.EX[k].tm} (the table says ${tab}%)`; }).filter(Boolean);
    return rows.length ? `<p class="small muted ratio-note">Loaded from your own sets: ${rows.join('; ')}. Each follows what you lift, a little after every session.</p>` : '';
  }
  function swapExercise(ei, exId) {
    const s = state.current, e = s.exercises[ei];
    if (!exId || !E.swapOptions(state, e.slotKey).includes(exId)) return;
    if (e.sets.some(x => x.done && x.kind !== 'warm')) { toast('Untick the logged sets first, or keep this exercise today'); render(); return; }
    const restFrom = e.sets.some(x => x.timerSrc); // a ticked warm-up started the running rest: it names the new exercise (A18 C1P5-02)
    const P = state.program; delete P.swaps[e.slotKey];
    const asRun = Object.assign({}, state, { settings: Object.assign({}, state.settings, { energy: s.energy || '' }) }); // the Eating setting the session opened under: a change made since applies from the next session
    const planned = (E.buildSession(asRun, s.mode).exercises.find(x => x.slotKey === e.slotKey) || {}).ex;
    if (exId === planned) toast(`Back to the plan's ${E.exerciseName(state, exId)}`); // swapping back un-pins the slot, so the variations rotate again
    else { P.swaps[e.slotKey] = exId; toast(`${E.exerciseName(state, exId)} pinned (change in Program)`); }
    // Rebuild this exercise only, from a fresh plan under the same mode.
    const fresh = E.buildSession(asRun, s.mode).exercises.find(x => x.slotKey === e.slotKey);
    fresh.sets.forEach(x => { x.done = false; x.actualReps = null; x.rpe = null; x.actualW = null; });
    s.exercises[ei] = fresh;
    addLog(`${E.exerciseName(state, exId)} now fills the ${e.slotKey.replace(/_/g, ' ')} slot.`);
    if (ui.lastDeleted && ui.lastDeleted.ei === ei) ui.lastDeleted = null;
    // a typo check on the exercise that is gone
    if (ui.sheet && ui.sheet.ei === ei) { ui.sheet = null; renderSheet(); }
    if (ui.editSets) delete ui.editSets[ei];
    if (restFrom && state.timer && ui.timer && state.timer.label !== fresh.name) { state.timer.label = fresh.name; armSw(); tickTimer(); }
    afterSetChange();
    save(); render();
  }
  function planKey() { return JSON.stringify([LIFTS.map(l => [state.lifts[l].oneRM, state.lifts[l].tm]), state.settings.barWeight, state.settings.plates]); } // what the loads follow
  function finishLifting(force) {
    const s = state.current;
    const open = s.exercises.reduce((n, e) => n + (s.skippedSlots.includes(e.slotKey) ? 0 : e.sets.filter(x => !x.done && x.kind !== 'warm').length), 0);
    if (open > 0 && !force) { ui.confirm = 'finish'; render(); return; }
    ui.confirm = null; stopTimer(); releaseAwake();
    ui.todayScroll = scroller().scrollTop; // "Back to the sets" returns here
    s.phase = 'post'; s.finishedAt = Date.now(); ui.postPlan = planKey();
    let lastDone = 0; s.exercises.forEach(e => e.sets.forEach(x => { if (x.done && x.doneAt) lastDone = Math.max(lastDone, x.doneAt); }));
    let end = lastDone && s.finishedAt - lastDone > 30 * 60000 ? lastDone + 5 * 60000 : s.finishedAt; // left open long after the last set
    if (!lastDone && s.finishedAt - s.startedAt > 3 * 3600000) end = s.startedAt + (s.estMinutes || 60) * 60000; // nothing ticked and left open for hours
    s.durationMin = s.backfill ? 0 : Math.min(600, Math.max(1, Math.round((end - s.startedAt) / 60000)));
    s.post = s.post && s.post.difficulty ? s.post : { difficulty: 0 };
    ui.quietUntil = performance.now() + 600;
    save(); render(); scrollToY(0);
  }
  function abandon() {
    const s = state.current; stopTimer(); releaseAwake();
    if (s && s.setLightRest) { state.program.lightRestOfWeek = false; const i = state.log.findIndex(l => l && /Second red check-in/.test(l.msg) && (l.date === todayISO() || l.date === s.date)); if (i >= 0) state.log.splice(i, 1); }
    state.current = null; ui.confirm = null; ui.sheet = null; renderSheet();
    save(); render(); scrollToY(0);
  }

  // ---------- Post-session ----------
  function renderPost() {
    const s = state.current;
    // Each lift read today beside its max (A17 C1P6-D03), so progress, or a drop on its way, is read before you save:
    // green at or over the max, amber under the line where calibration lowers a max. A deload or easy week is not read into the maxes: no colour.
    // A max that saving moves has a row even with no estimate to show: sets all under RPE 6.5 give none, yet two such
    // sessions in a row can raise the max (the calibration's easy-sets rise), and "the rest hold" must be true.
    const unread = s.isDeload || s.isRest, moves = {}, est = {}, after = calibPreview(s, moves); bestE1rm(s, after).forEach(x => { est[x.lift] = x.e1rm; });
    const rows = LIFTS.filter(l => est[l] != null || moves[l] != null).map(l => { const x = { lift: l, e1rm: est[l] }, max = state.lifts[l].oneRM, p = Math.round((x.e1rm / max - 1) * 1000) / 10, to = moves[l];
      if (est[l] == null) return `<span>${LIFTNAME[l]}</span><b class="num">\u2013</b><span class="small muted num">max ${max} <b class="post-move ${to > max ? 'up' : 'down'}">\u2192 ${to}</b></span><span class="pill">easy sets</span>`;
      return `<span>${LIFTNAME[x.lift]}</span><b class="num">~${Math.round(x.e1rm)}</b>${max > 0 ? `<span class="small muted num">max ${max}${to != null ? ` <b class="post-move ${to > max ? 'up' : 'down'}">\u2192 ${to}</b>` : ''}</span><span class="pill num ${unread ? '' : p >= 0 ? 'green' : x.e1rm < max * E.TUNE.calibrate.downAt ? 'yellow' : ''}">${p === 0 ? 'level' : `${p > 0 ? '+' : ''}${p.toFixed(1)}%`}</span>` : '<span></span><span></span>'}`; }).join('');
    return `<div class="card">
      <h2>How did that go?</h2>
      <div class="small muted">${s.backfill ? `Logged for ${fmtDate(s.date)}` : `${s.durationMin} min of lifting`}</div>
      ${rows ? `<div class="post-est" role="group" aria-label="Today's estimate against your max"><span class="small muted cap">Today's estimate against your max${unread ? `. ${s.isRest ? 'An easy' : 'A deload'} week leaves your maxes alone.` : ''}</span>${rows}${Object.keys(moves).length ? '<span class="small muted cap">\u2192 the max once you save this session. The rest hold.</span>' : ''}</div>` : ''}
      ${(nb => nb.length ? `<div class="callout good">New best: ${nb.map(b => `<b class="num">${LIFTNAME[b.l]} ${b.w} × ${b.r}</b> <span class="small num">(was ${b.was})</span>`).join(', ')}</div>` : '')(newBests(s))}
      <div class="q"><span class="label">Overall, that session was</span>
        <div class="seg wrap">${[1, 2, 3, 4].map(v => `<button data-action="post-diff" data-v="${v}" aria-pressed="${s.post.difficulty === v}">${DIFF[v]}<small>${['', 'plenty left', 'hard, felt right', 'barely got through', 'should have gone light'][v]}</small></button>`).join('')}</div></div>
      ${unread || s.isTest ? '' : '<p class="small muted">This, your RPEs and your next soreness set next week\'s sets.</p>'}
      <button class="btn primary block" data-action="post-next">Save session</button>
      <button class="btn quiet block" data-action="post-back">Back to the sets</button>
    </div>`;
  }
  // What saving this session will do to each max: the calibration itself, run on a copy of the lifts and the program
  // (it reads the session's rating too: a session that crushed you raises nothing), so the arrow is the engine's answer.
  // out: the maxes that move. Returns the copy, whose ratios are the ones the session is then read with.
  function calibPreview(s, out) {
    if (!s || state.settings.autoCalibrate === false || (s.ts || 0) <= (state.program.calibBaseTs || 0)) return null;
    try {
      const copy = { settings: state.settings, lifts: JSON.parse(JSON.stringify(state.lifts)), program: JSON.parse(JSON.stringify(state.program)), ratio: JSON.parse(JSON.stringify(state.ratio || {})) }; // the variations' ratios too: without them a variation was previewed on the catalog's share
      E.calibrate(copy, s);
      for (const l of LIFTS) if (copy.lifts[l].oneRM !== state.lifts[l].oneRM) out[l] = copy.lifts[l].oneRM;
      return copy;
    } catch (e) { return null; }
  }
  // Today's estimate per lift, the same statistic the calibration reads (weighted mean of the rated sets).
  function bestE1rm(s, after) {
    const out = [], opts = after ? { mult: (id) => E.multOf(after, id) } : undefined; // read through the ratios saving will leave: a hard day on a variation that its ratio answers is not shown as a low max
    for (const l of LIFTS) { const r = E.sessionEstimate(s, l, state.lifts[l].oneRM, opts); if (r) out.push({ lift: l, e1rm: r.est }); }
    return out;
  }

  // What you have lifted at your best: the heaviest weight done for at least 1, 3, 5 and 8 reps on each competition lift, and the
  // first day it was. Made reps only, so nothing here is an estimate.
  const BEST_REPS = [1, 3, 5, 8];
  function doneSets(s, lift, f) { for (const e of s.exercises || []) if (e.ex === 'comp_' + lift && !(s.skippedSlots || []).includes(e.slotKey)) for (const x of e.sets || []) { const w = x.actualW != null ? x.actualW : x.w, r = x.actualReps != null ? x.actualReps : x.reps; if (x.done && x.kind !== 'warm' && w > 0 && r > 0 && !(x.w > 0 && x.okW !== w && (w < x.w * 0.6 || w > x.w * 1.4))) f(w, r); } } // a likely typo left unanswered is no best
  function bestSets(lift) {
    const best = {};
    for (const s of state.sessions) if (!s.skipped) doneSets(s, lift, (w, r) => { for (const n of BEST_REPS) if (r >= n && !(best[n] && best[n].w >= w)) best[n] = { w, date: s.date }; });
    return best;
  }
  // Today's sets that beat every earlier one of as many reps or more: one a lift, the one worth most. A lift with no earlier set to beat has none.
  function newBests(s) {
    const out = [];
    for (const l of LIFTS) {
      const past = []; for (const o of state.sessions) if (!o.skipped && o.id !== s.id && (o.ts || 0) < (s.ts || 0)) doneSets(o, l, (w, r) => past.push([w, r]));
      let top = null; doneSets(s, l, (w, r) => { const was = past.reduce((m, p) => (p[1] >= r && p[0] > m ? p[0] : m), 0); if (was > 0 && w > was && !(top && E.e1rm(top.w, top.r, 10) >= E.e1rm(w, r, 10))) top = { l, w, r, was }; });
      if (top) out.push(top);
    }
    return out;
  }
  function bestCard() {
    const B = LIFTS.map(l => bestSets(l)), any = B.some(b => b[1]), recent = new Date(); recent.setDate(recent.getDate() - 14); const since = todayISO(recent);
    return foldCard('hist-best', 'Best sets', any ? `<div class="tablewrap"><table class="best-t"><tr><th>Lift</th>${BEST_REPS.map(n => `<th class="num">${n}${n > 1 ? '+ reps' : ' rep'}</th>`).join('')}</tr>${LIFTS.map((l, i) => `<tr><td>${LIFTNAME[l]}</td>${BEST_REPS.map(n => { const b = B[i][n]; return `<td class="num${b && b.date >= since ? ' new' : ''}">${b ? `<b>${b.w}</b><small>${histDate(b.date)}</small>` : '\u2013'}</td>`; }).join('')}</tr>`).join('')}</table></div><p class="small muted">The most you have lifted for at least that many reps, and when you first did. Green: in the last two weeks.</p>` : '<p class="muted small">Your best sets on the three lifts land here.</p>', { sum: any ? LIFTS.map((l, i) => (B[i][1] ? `${LIFTNAME[l]} ${B[i][1].w}` : '')).filter(Boolean).join(' · ') : 'None yet' });
  }

  function completeSession() {
    const s = state.current;
    let undoBackfill = null; // a past session moves the plan on and calibrates, so it gets an Undo like a skip
    if (s.backfill) { snapshot(`Logged ${s.dayName} for ${fmtDate(s.date)}`, { removeSessionId: s.id }); undoBackfill = state.undo; }
    // Accessory double progression.
    const reducedDay = s.isDeload || s.isRest || s.isTest || s.mode === 'light';
    for (const e of s.exercises) {
      if (e.lift || e.load === 'bw' || s.skippedSlots.includes(e.slotKey)) continue; // a bodyweight exercise keeps no working weight: no plan reads one
      // set by hand after sets were done at another weight: it is next time's
      const a = state.acc[e.ex]; if (a && !a.updated && !(a.reps > 0) && e.sets.some(x => x.done && x.w !== a.weight)) continue;
      const prevW = state.acc[e.ex] ? state.acc[e.ex].weight : null, prevSuspect = state.acc[e.ex] ? state.acc[e.ex].suspect : null;
      const p = reducedDay ? null : E.accessoryProgress(state, { load: e.load, repRange: e.repRange, prevW, prevSuspect, cut: e.cut, del: e.del, sets: e.sets.map(x => ({ kind: x.kind, done: x.done, w: x.actualW != null ? x.actualW : x.w, reps: x.reps, actualReps: x.actualReps, rpe: x.rpe, okW: x.okW })) });
      if (p) { const old = state.acc[e.ex] || {}, rec = p.suspect ? Object.assign({ weight: p.weight, updated: s.date, suspect: p.suspect }, old.goal > 0 ? { goal: old.goal } : {}) : { weight: p.weight, updated: s.date }, rr = p.suspect ? (state.acc[e.ex] || {}).reps : e.repRange[0]; if (rr > 0) rec.reps = rr; if (p.goal > rr) rec.goal = p.goal; state.acc[e.ex] = rec; if (p.suspect) addLog(`${e.name}: ${p.suspect} looks like a typo; next time stays ${p.weight}. Real? Change it in Settings.`); }
      else { const d = e.sets.find(x => x.done && x.actualW > 0); if (d && !state.acc[e.ex]) state.acc[e.ex] = { weight: d.actualW, updated: s.date }; }
    }
    // Calibrate the maxes from what was actually lifted today.
    const predates = (s.ts || 0) <= (state.program.calibBaseTs || 0);
    if (predates) s.calibrated = true;
    const cal = predates ? [`${s.dayName} predates your last max reset, so the maxes stay.`] : calibrateSession(s);
    cal.forEach(addLog);
    delete s.setLightRest;
    s.exercises.forEach(e => { delete e.fold; e.sets.forEach(x => { delete x.doneAt; delete x.timerSrc; delete x.autoW; if (!e.repRange) delete x.autoReps; }); }); delete s.lastEi;
    delete s.startedAt; delete s.finishedAt; delete s.estMinutes; // only an open session reads these: the logged one is what a reload gives, so the first save after a reload rewrites nothing (C1P6-05)
    s.savedAt = Date.now(); delete s.phase;
    state.current = null; state.undo = undoBackfill; stopTimer();
    state.sessions.push(s); Store.pushSession(s);
    if (s.backfill) { state.sessions.sort((a, b) => (a.ts || 0) - (b.ts || 0)); addLog(`${s.dayName} logged after the fact for ${fmtDate(s.date)}.`); }
    afterSession(s.id);
    const R = state.lastReport, fresh = R && R.sessionId === s.id;
    if (fresh) { if (cal.length) R.lines = cal.concat(R.lines).slice(0, 30); }
    else if (R && !/^(Maxes |Session |Back after)/.test(R.title)) { // an undismissed review stays, with today's max lines first
      // and without an earlier session's: they were "after the last session" only until this one (C1P6-01; each History row keeps its own)
      const older = new Set(); for (const x of state.sessions) if (x !== s && x.calibLines) x.calibLines.forEach(l => older.add(l));
      R.lines = cal.concat(R.lines.filter(l => !older.has(l))).slice(0, 30);
      if (!R.lines.length) state.lastReport = null; else if (cal.length) R.sessionId = s.id; // it now leads with today's maxes, so today it sits above the next plan like any fresh report
    }
    else if (cal.length) { const moved = cal.some(l => / -> /.test(l)); state.lastReport = { title: moved ? `Maxes calibrated from ${fmtDate(s.date)}` : `Maxes held after ${fmtDate(s.date)}`, lines: cal.slice(0, 30), sessionId: s.id }; }
    releaseAwake();
    if (state.settings.backupOffer && !Store.db) state.backupOffer = true; // the one-tap offer on Today
    ui.quietUntil = performance.now() + 700; // a second tap on Save must not land on whatever Today shows there
    save(); render(); scrollToY(0);
    setTimeout(() => applyUpdateIfSafe(false), 1500);
  }
  function afterSession(sid) {
    const P = state.program, pos = E.position(state);
    const wasLastDay = P.dayIdx === E.DAYS.length - 1;
    const lines = [];
    let title = null;
    if (wasLastDay) {
      P.lightRestOfWeek = false; P.pushOn = false; P.pendingDeload = false; // a suggestion not taken lapses; this week's review can raise it again
      const willEndMeso = !pos.rest && P.week >= E.totalWeeks(pos.block);
      if (!pos.rest && !pos.isDeload && !pos.isTest) {
        const r = E.weeklyReview(state, sessionsOfWeek(), sessionsOfMeso());
        P.setAdj = r.setAdj; P.loadAdj = r.loadAdj; P.flags = r.flags;
        if (r.volumeDial != null) P.volumeDial = r.volumeDial;
        if (r.tmPct != null && r.tmPct !== state.settings.tmPct) { state.settings.tmPct = r.tmPct; LIFTS.forEach(l => E.applyTM(state, l, state.lifts[l].oneRM)); }
        r.log.forEach(l => { addLog(l); lines.push(l); });
        if (r.suggestDeload) P.pendingDeload = true;
        title = `Week ${P.week} review`;
      }
      if (willEndMeso) {
        const mr = E.mesoReview(state, sessionsOfBlock(), !!pos.block.test);
        for (const l of LIFTS) if (mr.oneRM[l]) { E.applyTM(state, l, mr.oneRM[l]); if (pos.block.test) state.lifts[l].est = mr.oneRM[l]; }
        mr.log.forEach(l => { addLog(l); lines.push(l); });
        title = `${pos.block.name} block complete`;
        P.pendingDeload = false;
      }
    }
    const res = E.advanceDay(state), head = blockEndLines(res, lines, pos);
    if (res.restDone) title = title || 'Light week complete';
    lines.unshift(...head);
    if (lines.length) state.lastReport = { title: title || 'Update', lines, sessionId: sid || null };
  }
  // What a finished week or block changed, as report and log lines. head: a macro's end leads with the stall and the easy weeks: Today shows three lines.
  function blockEndLines(res, lines, pos) {
    const P = state.program, head = [];
    if (res.restDone) { const nb = E.BLOCKS[P.blockIdx]; lines.push(`${pos.inserted ? 'Deload' : 'Easy'} week done. ${nb.name} picks up next session.`); addLog(`${pos.inserted ? 'Deload' : 'Easy'} week complete.`); }
    if (res.tmUp) { lines.push(`A clean block: the Training Max comes back up to ${Math.round(res.tmUp * 1000) / 10}% of 1RM.`); addLog(`Training Max back up to ${Math.round(res.tmUp * 1000) / 10}%.`); }
    if (res.dialUp) { lines.push(P.volumeDial > 0 ? `Volume dial up to +${P.volumeDial}: a clean block earns one more set per barbell exercise.` : `Volume dial back up to ${P.volumeDial}: a clean block earns a set back per barbell exercise.`); addLog(`Volume dial up to ${P.volumeDial > 0 ? '+' : ''}${P.volumeDial}.`); }
    if (res.stall) { for (const l of res.stall.lines) { head.push(l); addLog(l); } }
    if (res.setLines) { for (const l of res.setLines) { lines.push(l); addLog(l); } }
    if (res.mesoDone) { const nb = E.BLOCKS[P.blockIdx]; if (P.special) head.push(`Macro complete: ${P.special.weeksLeft > 1 ? `a ${P.special.weeksLeft}-week easy break` : 'an easy week'} first, then ${nb.name} starts again.`); else lines.push(`Next up: ${nb.name} block (${nb.focus.toLowerCase()}), variation set ${P.variantSet || 'A'}.`); }
    return head;
  }
  // The deload a recovered lifter may skip (engine: deloadOffer): Today asks once, on the deload's first day. The block ends
  // as the deload's last day would end it; the Undo above puts the deload back.
  function offerNow() { const P = state.program, pos = E.position(state); return P.deloadOffer && pos.isDeload && !pos.inserted && P.dayIdx === 0 && !state.current ? E.deloadOffer(state) : null; } // asked again each time: the next block, the Peak or the Eating setting may have changed since
  function offerNext(o) { const m = E.MACRO[(state.program.macroPos || 0) + 1]; return o.to === 'easy' || !m ? 'the easy week' : `${E.BLOCKS.find(b => b.id === m.block).name} ${m.variant}`; }
  function renderOffer(o) {
    const n = E.TUNE.fresh.cleanRun + 1;
    return `<div class="card"><h2 class="card-h">You may skip this deload</h2><p>You look recovered: readiness averaged ${o.ready} over the last two weeks, your maxes held, and no review has read fatigue in ${n} blocks. ${o.to === 'easy' ? 'The easy week that ends this macro clears the same fatigue, so it can come now.' : `${offerNext(o)} can start now; its own deload stays.`}</p><p class="small muted">Not sure, or something aches? Keep it: a deload costs a week, not strength.</p><div class="btnrow"><button class="btn primary" data-action="offer-keep">Keep the deload</button><button class="btn" data-action="offer-skip">Skip to ${esc(offerNext(o))}</button></div></div>`;
  }
  function skipDeloadNow() {
    const o = offerNow(); if (!o) { render(); return; }
    const pos = E.position(state), to = offerNext(o), lines = [];
    snapshot('Skipped the deload');
    const res = E.skipDeload(state); if (!res) { state.undo = null; render(); return; }
    addLog(`Deload skipped: recovered, readiness ${o.ready} over two weeks. ${to.charAt(0).toUpperCase() + to.slice(1)} starts.`);
    const head = blockEndLines(res, lines, pos); lines.unshift(...head);
    state.lastReport = { title: `${pos.block.name} block complete`, lines, sessionId: null }; ui.checkin = null; ui.backfill = null;
    save(); render(); scrollToY(0);
  }

  // ---------- The change log, as read ----------
  // Same-day entries under one date, oldest first within the day; housekeeping lines and all but
  // the last by-hand dial setting of a day left out; "holding" lines with one reason merged.
  const LOG_NOISE = /^(No sets changed|Set counts and flags from past|This week's review will|It comes before the maxes|It predates the last max reset|Maxes re-read .*: unchanged|Deload and easy-week sessions (do not|leave)|A test (week )?sets the maxes once)/;
  function mergeHolds(lines) { // "Squat: x." and "Bench: x." say the same thing once
    const out = [], seen = {};
    for (const l of lines) {
      const m = /^(Squat|Bench|Deadlift)(: .+)$/.exec(l);
      if (!m) { out.push(l); continue; }
      const at = seen[m[2]];
      if (at != null && !out[at].slice(0, out[at].indexOf(':')).includes(m[1])) out[at] = out[at].replace(':', `, ${m[1]}:`);
      else { seen[m[2]] = out.length; out.push(l); }
    }
    return out;
  }
  function tidyLog(log) {
    const days = [];
    for (const l of log) {
      if (!l || !l.msg || LOG_NOISE.test(l.msg)) continue;
      let g = days[days.length - 1]; if (!g || g.date !== l.date) days.push(g = { date: l.date, lines: [] });
      if (/^Volume dial set to .* by hand\.$/.test(l.msg) && g.lines.some(x => /^Volume dial set to/.test(x))) continue; // the log is newest first: this one was overwritten the same day
      g.lines.push(l.msg);
    }
    days.forEach(g => { g.lines = mergeHolds(g.lines.slice().reverse()); });
    return days;
  }

  // ---------- Program ----------
  // Each 1RM against where this block started (the calibration's own record): progress without opening History.
  function blockMoves() {
    const parts = LIFTS.filter(l => state.lifts[l].beganRM > 0 && state.lifts[l].oneRM > 0).map(l => { const d = Math.round((state.lifts[l].oneRM - state.lifts[l].beganRM) * 10) / 10; return `${LIFTNAME[l]} <b class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d ? (d > 0 ? '+' : '\u2212') + Math.abs(d) : 'level'}</b>`; });
    return parts.length ? `<p class="small num block-moves"><span class="muted">1RM since this block began:</span> ${parts.join(' \u00b7 ')}</p>` : '';
  }
  // What the energy setting does to the plan, and what it means for the block you are in.
  function energyNote(pos) {
    const en = E.energyOf(state), b = pos.isRest ? '' : pos.block.id, since = state.settings.energySince;
    const wks = since ? Math.floor(daysBetween(since, todayISO()) / 7) : 0, when = since && en !== 'maintain' ? ` <span class="muted">Since ${fmtDate(since)}${wks >= 1 ? ` (${wks} week${wks === 1 ? '' : 's'})` : ''}.</span>` : '';
    if (en === 'deficit') return `<b>Deficit:</b> one set fewer on every barbell lift (never under two), no bonus reps, and no sets added while it lasts. Loads and accessories stay as written: the weight on the bar is what keeps strength and muscle through a cut. The last set of each lift is planned at RPE 8.5 or under, so a rep may come off.${b === 'build' ? ' Build in a deficit holds muscle rather than adding it.' : b === 'strength' ? ' Heavy sets at low volume are what a cut is best spent on.' : b === 'peak' ? ' A test in a deficit reads low: eat at maintenance through the Peak and test weeks if you can.' : ''}${when}`;
    if (en === 'surplus') return `<b>Surplus:</b> the plan as written, at the same careful pace. After a week with no sign of fatigue, an earned set need not wait for the plan's own step-up (while the week's barbell sets rise no more than a fifth), and the accessories can earn their extra set in Strength as well as Build. A small surplus is enough; a bigger one mostly adds fat.${b === 'build' ? ' Build is the block a surplus pays for most.' : ''}${when}`;
    return `<b>Maintenance:</b> the plan as written: full sets, bonus reps on a good day, and a set earned when a week goes well. Strength still climbs at maintenance; muscle comes more slowly than in a surplus.${b === 'build' ? ' A small surplus gets more out of a Build block, but none is needed.' : ''}`;
  }
  function renderProgram() {
    const P = state.program, pos = E.positionLabel(state), en = E.energyOf(state);
    const inPeak = (E.MACRO[P.macroPos || 0] || {}).block === 'peak'; // unticked mid-Peak, the block still runs to its test week
    const macro = E.MACRO.filter(m => !(m.block === 'peak' && state.settings.includePeak === false && !inPeak));
    let cells = '';
    macro.forEach((m, mi) => {
      const b = E.BLOCKS.find(x => x.id === m.block);
      for (let w = 1; w <= E.totalWeeks(b); w++) {
        const isD = w > b.weeks;
        const now = !(pos.isRest && P.special && P.special.macroEnd) && mi === (P.macroPos || 0) && w === P.week; // an inserted easy week marks the week it pauses
        cells += `<div class="w ${isD ? 'deload' : b.id} ${now ? 'now' : ''}" title="${b.name} ${m.variant} week ${w}">${isD ? (b.test ? 'T' : 'D') : b.id[0].toUpperCase() + w}</div>`;
      }
    });
    cells += `<div class="w deload ${pos.isRest && P.special && P.special.macroEnd ? 'now' : ''}" title="Easy week">E</div>`;
    const macroWeeks = macro.reduce((n, m) => n + E.totalWeeks(E.BLOCKS.find(x => x.id === m.block)), 0) + 1;
    const mode = planModeNow(pos); // the days still to come run as Today will offer them (light after two reds, trimmed while pushing on)
    const week = [0, 1, 2, 3].map(d => { const saved = P.dayIdx, ease = P.easeBack; P.dayIdx = d; if (ease > 0) P.easeBack = Math.max(0, ease - (d - saved)); /* the second lifts' wait after a deficit runs out day by day, as the sessions will */ try { return E.buildSession(state, d >= saved ? mode : 'full'); } finally { P.dayIdx = saved; P.easeBack = ease; } }); // a throw must not leave the position moved
    const sets = LIFTS.map(l => { const n = weekSets(l), cap = E.capFor(state, l); return `<div class="stack"><div class="row between small"><span>${LIFTNAME[l]} pattern</span><span class="num"><b>${n}</b> / ${cap} sets</span></div><div class="bar"><i style="width:${Math.min(100, n / cap * 100)}%"></i></div></div>`; }).join('');
    const adj = LIFTS.map(l => `<tr><td>${LIFTNAME[l]}</td><td class="num">${state.lifts[l].oneRM}</td><td class="num">${state.lifts[l].tm}</td><td class="num">${P.setAdj[l] > 0 ? '+' : ''}${P.setAdj[l]}</td><td class="num">${P.loadAdj[l] ? (P.loadAdj[l] > 0 ? '+' : '') + Math.round(P.loadAdj[l] * 1000) / 10 + '%' : '—'}</td><td>${P.flags[l] ? '⚑'.repeat(P.flags[l]) : ''}</td></tr>`).join('');
    const slotKeys = Object.keys(E.SWAPS).filter(k => E.SWAPS[k].length > 1);
    const blk = pos.isRest || pos.isDeload ? null : pos.block;
    const varNames = ['squat_variation', 'bench_variation', 'hinge_variation'].map(k => { for (const s of week) { const e = s.exercises.find(x => x.slotKey === k); if (e) return e.name; } return ''; }).filter(Boolean), varText = varNames.length ? ` Variations: ${esc(varNames.join(', '))}.` : ''; // as this week's plan runs them, a pinned one included
    const blockOf = (id) => E.BLOCKS.find(b => b.id === id), pctRange = (rows) => `${Math.round(rows[0].pct * state.settings.tmPct * 100)}-${Math.round(rows[rows.length - 1].pct * state.settings.tmPct * 100)}%`;
    const blockText = {
      build: `Sets of 8 down to 6 at ${pctRange(blockOf('build').primary)} of 1RM (deadlift 6 down to 5 at ${pctRange(blockOf('build').primaryByLift.deadlift)}), about 3% heavier each week, plus a set when you recover well.${varText}`,
      strength: `Sets of 5, 4, then 3 at ${pctRange(blockOf('strength').primary)} of 1RM, then a deload. Week 3 opens with a single at about RPE 8.${varText}`,
      peak: `Heavy triples, then doubles, at ${pctRange(blockOf('peak').primary)} of 1RM. Then a test week: work up to a single at RPE 9, and your new maxes come from it.`,
    };
    const dial = P.volumeDial || 0, pinned = slotKeys.filter(k => P.swaps[k]).length;
    const SLOT = { bench_secondary: 'Second bench', press_secondary: 'Second press', back_vertical: 'Vertical pull', back_horizontal: 'Row', delts: 'Side delts' };
    // a pinned bar position is the one you do not compete in, as the engine runs it, also after "Your squat" changed
    const pin = (k) => (/^(high|low)_bar_squat$/.test(P.swaps[k] || '') ? (state.settings.squatStyle === 'highbar' ? 'low_bar_squat' : 'high_bar_squat') : P.swaps[k]);
    const slotName = (k) => SLOT[k] || k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
    const log = tidyLog(state.log);
    let logShown = log, logMore = 0;
    if (!ui.logAll) { let n = 0; logShown = []; for (const g of log) { if (n >= 5 && logShown.length) break; logShown.push(g); n += g.lines.length; } logMore = log.slice(logShown.length).reduce((m, g) => m + g.lines.length, 0); }
    return FOLD_ALL + foldCard('prog-macro', `${macroWeeks}-week macro`, `<div class="timeline" style="grid-template-columns:repeat(${Math.min(12, macroWeeks)},1fr)">${cells}</div>
        <div class="row small muted" style="gap:14px"><span><span class="dot" style="background:var(--good)"></span> Build ×2</span><span><span class="dot" style="background:var(--accent)"></span> Strength ×2</span>${macro.some(m => m.block === 'peak') ? '<span><span class="dot" style="background:var(--bad)"></span> Peak + test</span>' : ''}<span>D deload · E easy week</span></div>
        ${blk ? `<p><b>${esc(blk.name)} ${esc(P.variantSet || 'A')}:</b> ${blockText[blk.id]}</p>` : `<p><b>${pos.isDeload ? 'Deload week' : 'Easy week'}:</b> ${pos.isDeload ? `fewer sets at reduced loads; ${pos.inserted ? 'the block then resumes' : 'the next block follows'}.` : 'half the sets at half the loads, on variations.'}</p>`}
        <label class="f dial-row"><span>Eating <span class="muted" style="font-weight:500">under, at or over what you burn. It sets how much work the plan asks for.</span></span><select id="energy" data-action="energy"><option value="deficit" ${en === 'deficit' ? 'selected' : ''}>Deficit (losing weight)</option><option value="" ${en === 'maintain' ? 'selected' : ''}>Maintenance (holding weight)</option><option value="surplus" ${en === 'surplus' ? 'selected' : ''}>Surplus (gaining weight)</option></select></label>
        <p class="small energy-note">${energyNote(pos)}</p>
        <label class="f dial-row"><span>Volume dial <span class="muted" style="font-weight:500">adds or removes a set on every barbell exercise. It drops with chronic fatigue; a clean Build block earns it back.</span></span><select id="dial" data-action="dial"><option value="-2" ${dial === -2 ? 'selected' : ''}>−2 (two fewer per exercise)</option><option value="-1" ${dial === -1 ? 'selected' : ''}>−1</option><option value="0" ${dial === 0 ? 'selected' : ''}>0 (as written)</option><option value="1" ${dial === 1 ? 'selected' : ''}>+1</option><option value="2" ${dial === 2 ? 'selected' : ''}>+2 (two more per exercise)</option></select></label>`, { sum: `Now: ${pos.isRest ? 'Easy week · ' : ''}${esc(pos.label)}${dial ? ` · dial ${dial > 0 ? '+' : ''}${dial}` : ''}${en !== 'maintain' ? ` · ${en}` : ''}` })
      + foldCard('prog-week', "This week's plan", week.map((s, di) => `<details ${di === P.dayIdx ? 'open' : ''}><summary class="row between" style="padding:6px 26px 6px 0;min-height:44px"><b>${esc(s.dayName)}</b><span class="small muted">${((t) => `${t.req} min${t.opt ? ` (+${t.opt} optional)` : ''}`)(planMinutes(s))}</span></summary>
          <div class="tablewrap"><table class="wk-plan">${s.exercises.map(e => { const work = e.sets.filter(x => x.kind === 'work' || x.kind === 'backoff'), f = work[0] || e.sets[0], op = e.sets.find(x => x.kind === 'single'), tst = e.sets.some(x => x.kind === 'test'); return `<tr><td>${esc(e.name)}${e.optional ? ' <span class="muted small">(opt.)</span>' : ''}</td><td class="num">${tst ? 'single + ' : op ? `1×1 + ` : ''}${work.length}×${e.repRange ? repsAim(e) : f.reps}${work.some(x => x.plus > 0) ? '+' : ''}</td><td class="num">${op ? `${op.w} / ` : ''}${f.w != null ? f.w : (e.load === 'bw' ? 'bw' : '—')}</td><td class="muted small">${e.pctTM != null ? pctLabel(e) : ''}</td></tr>`; }).join('')}</table></div></details>`).join(''), { sum: `${week.length} sessions, about ${Math.max(...week.map(s => planMinutes(s).req))} min at most, plus optional extras` })
      + foldCard('prog-sets', 'Weekly working sets', `${sets}<p class="small muted">Competition lift plus close variations. The cap is the weekly total that earned sets can't pass; sets are added only while you recover.</p>`, { closed: true, sum: LIFTS.map(l => `${LIFTNAME[l]} ${weekSets(l)}/${E.capFor(state, l)}`).join(' · ') })
      + foldCard('prog-maxes', 'Maxes and adjustments', `<div class="tablewrap"><table class="maxes-t"><tr><th>Lift</th><th class="num">1RM</th><th class="num">TM</th><th class="num">Sets</th><th class="num">Load</th><th>Flags</th></tr>${adj}</table></div>
        ${blockMoves()}<p class="small muted">Sets and Load: this week's changes. A flag marks a hard week (missed reps, a crushing session, lasting soreness); two flags each on two lifts suggest a deload.</p>
        ${state.current ? '<p class="small muted">Deload and easy-week changes wait until this session is finished.</p>' : `<div class="btnrow">${pos.isRest || pos.isDeload || pos.isTest ? '' : '<button class="btn" data-action="deload-now-confirm">Deload now</button>'}${pos.isRest || pos.isDeload ? '' : '<button class="btn" data-action="rest-now-confirm">Easy week</button>'}</div>`}
        ${ui.confirm === 'deload' ? `<div class="callout warn">${deloadEffect(true)}<div class="btnrow" style="margin-top:8px"><button class="btn sm primary" data-action="deload-now">Yes</button><button class="btn sm" data-action="confirm-cancel">No</button></div></div>` : ''}
        ${ui.confirm === 'rest' ? `<div class="callout warn">Insert an easy week (half sets, half loads)? Best once or twice a year, or when life gets heavy.<div class="btnrow" style="margin-top:8px"><button class="btn sm primary" data-action="rest-now">Yes</button><button class="btn sm" data-action="confirm-cancel">No</button></div></div>` : ''}
        <label class="f">After this block, run<select id="next-block" data-action="next-block"><option value="">the normal sequence</option>${E.BLOCKS.map((b, i) => `<option value="${i}" ${P.nextBlockOverride === i ? 'selected' : ''}>${b.name}</option>`).join('')}</select></label>`, { sum: LIFTS.map(l => `${LIFTNAME[l]} ${state.lifts[l].oneRM}`).join(' · ') })
      + foldCard('prog-swaps', 'Exercise choices', `<p class="small muted">Variations rotate each block. Pin one if your equipment or joints prefer it; pick (auto) to undo.</p>
        <div class="swap-list">${slotKeys.map(k => { const vset = pos.block && ((P.variantSet === 'B' && pos.block.variationB) || pos.block.variation); const def = (pos.isRest && E.REST.variation[k]) || (vset && vset[k]) || E.SWAPS[k][0]; const defName = E.exerciseName(state, (def === 'high_bar_squat' || def === 'low_bar_squat') ? (state.settings.squatStyle === 'highbar' ? 'low_bar_squat' : 'high_bar_squat') : def); return `<label class="swap-row${P.swaps[k] ? ' pinned' : ''}"><span>${slotName(k)}</span><select id="swap-${k}" data-action="pin-swap" data-k="${k}"><option value="">${esc(defName)} (auto)</option>${E.swapOptions(state, k).map(x => `<option value="${x}" ${pin(k) === x ? 'selected' : ''}>${esc(E.exerciseName(state, x))}</option>`).join('')}</select></label>`; }).join('')}</div>${ratioNote()}`, { closed: true, sum: pinned ? `${pinned} pinned, the rest automatic` : 'All automatic' })
      + foldCard('prog-why', 'Why things changed', log.length ? `<div class="loglist">${logShown.map(g => `<div class="item"><span class="d">${fmtDate(g.date)}</span><span class="lg">${g.lines.map(m => `<span>${arrows(m)}</span>`).join('')}</span></div>`).join('')}</div>${logMore ? `<button class="btn sm quiet" data-action="log-all">Show ${logMore} older</button>` : ''}` : '<p class="muted small">Nothing yet. Weekly reviews land here.</p>', { sum: log.length ? arrows(log[0].lines[log[0].lines.length - 1]) : 'Nothing yet' });
  }

  // ---------- History ----------
  // A session's sets, notes and buttons. Built only for rows that are open (from ui.histOpen, or
  // the moment you tap one): with every session shown, building them all was most of the History
  // tab's time (about 19,000 elements for three years).
  function histBody(s) {
    return `<div class="tablewrap" style="margin-top:8px"><table>${s.exercises.map(e => `<tr><td>${esc(e.name)}</td><td class="small num">${e.sets.filter(x => x.done && x.kind !== 'warm').map(x =>`${x.actualW != null ? x.actualW : (x.w != null ? x.w : 'bw')}×${x.actualReps != null ? x.actualReps : x.reps}${x.rpe != null ? '@' + x.rpe : ''}`).join(', ') || `<span class="muted">${(s.skippedSlots || []).includes(e.slotKey) ? 'skipped' : 'not done'}</span>`}</td></tr>`).join('')}</table></div>
          <div class="small muted" style="margin-top:6px">${[s.durationMin ? s.durationMin + ' min' : '', s.cardio && s.cardio.min ? `bike ${s.cardio.min} min` : '', s.backfill ? 'logged after the fact' : '', s.edited ? 'edited' : '', s.notes ? esc(s.notes) : ''].filter(Boolean).join(' · ')}</div>
          <div class="btnrow" style="margin-top:6px">${ui.confirmDel === s.id ? `<span class="small">Delete this session for good?</span><button class="btn sm danger-fill" data-action="delete-session" data-id="${s.id}" data-sure="1">Yes, delete</button><button class="btn sm" data-action="delete-cancel">Keep</button>` : `<button class="btn sm" data-action="edit-session" data-id="${s.id}">Edit</button><button class="btn sm quiet" data-action="delete-session" data-id="${s.id}" style="color:var(--bad)">Delete</button>`}</div>`;
  }
  // The week a logged session belongs to, in the program's words: a deload (also one taken early, which keeps the
  // week it paused), an easy or a test week is named, not given a week number of its own (C1P7-03).
  function weekName(s) { const b = s.blockName || ''; return s.isRest ? 'Easy week' : s.isDeload ? `${b} deload` : s.isTest ? 'Test week' : `${b} wk ${s.week}`; }
  // A date in History says its year once that is not this year: three years of rows read "Dec 8" three times (C1P8-04).
  function histDate(iso, long) { return (long ? fmtDateLong(iso) : fmtDate(iso)) + (iso.slice(0, 4) !== todayISO().slice(0, 4) ? ', ' + iso.slice(0, 4) : ''); }
  // The log as the program's weeks: each run of sessions of one week (a deload taken early splits the week it paused),
  // with what kind of week it was and its check-ins' readiness. A week started again after a layoff is two runs: "Ease back
  // in" starts it again with the same numbers and its review reads only what came after, so one point averaged both
  // sides of the gap. It shows as two sessions as far apart as the layoff rule's first tier (read from layoffOffer) with
  // the day not going on between them (a skipped day counts as a day). "Carry on as planned", or a session started with
  // the card unanswered, goes on with the next day: that is one week still, as its review read it (A19 R1-01).
  function weekRuns() {
    const runs = []; let g = null;
    for (const s of state.sessions) {
      const kind = s.isRest || s.isDeload ? 'off' : s.isTest ? 'test' : '', k = [s.mesoCount, s.blockIdx, s.week, kind].join('|');
      if (g && g.k === k && s.dayIdx <= g.di) g.again = true;
      if (g && g.k === k) g.di = s.dayIdx;
      if (s.skipped) continue;
      const layoff = !!g && g.again && window.AppCore.layoffOffer(daysBetween(g.d1, s.date), 0, {});
      if (!g || g.k !== k || layoff) runs.push(g = { k, kind, x0: s.ts, x1: s.ts, sum: 0, sx: 0, n: 0 });
      g.x1 = s.ts; g.d1 = s.date; g.di = s.dayIdx; g.again = false; if (s.readiness) { g.sum += s.readiness.score; g.sx += s.ts; g.n++; }
    }
    return runs;
  }
  // The charts' key for the weeks they shade, with only the kinds the log holds.
  function weekKey() {
    const has = (f) => state.sessions.some(s => !s.skipped && f(s));
    return (has(s => s.isDeload || s.isRest) ? '<span><span class="dot sq" style="background:var(--line)"></span> deload or easy week</span>' : '') + (has(s => s.isTest && !s.isDeload && !s.isRest) ? '<span><span class="dot sq" style="background:var(--accent-soft)"></span> test week</span>' : '');
  }
  function fillHistBody(el) {
    const b = el && el.querySelector(':scope > .hist-body'); if (!b || b.firstChild) return;
    const s = state.sessions.find(x => x.id === el.dataset.id); if (s) b.innerHTML = histBody(s);
  }
  // The trend card alone: a chart pick or step rebuilds only this, not the 60 session rows under it (C1P9-03).
  function trendCard() {
    const thisWeek = weekStart(Date.now()); // the week before a week is weekStart(k - 1): across a clock change a week is 167 or 169 hours, not 7 x 24 (C1P7-01)
    const latest = {}, gain = [];
    const trend = LIFTS.map(l => {
      const w = weeklyEst(l); const last = w[w.length - 1], prev = w[w.length - 2]; const lastWk = last ? weekStart(last.x) : 0;
      const label = lastWk === thisWeek ? 'This week' : lastWk === weekStart(thisWeek - 1) ? 'Last week' : last ? `Week of ${histDate(tsISO(lastWk))}` : '';
      const adjacent = prev && weekStart(prev.x) === weekStart(lastWk - 1), d = adjacent ? Math.round(last.y - prev.y) : 0;
      if (last) latest[l] = Math.round(last.y);
      // Is he getting stronger? One week against the next is mostly noise: the latest four weekly averages against the first four (C1P8-D03).
      if (w.length >= 8) { const avg = (a) => a.reduce((n, p) => n + p.y, 0) / a.length, g = Math.round(avg(w.slice(-4)) - avg(w.slice(0, 4))); gain.push(`${LIFTNAME[l]} ${g ? (g > 0 ? '+' : '') + g : 'level'}`); }
      // The week's change is spelled out on a line of its own: "~365 (-3)" beside the 1RM read as 3 under it (C1P8-D02).
      return `<div class="stack"><div class="row between"><b>${LIFTNAME[l]}</b><span class="small muted num">1RM ${state.lifts[l].oneRM} · TM ${state.lifts[l].tm}</span></div>${last ? `<div class="small muted num trend-wk">${label} ~${Math.round(last.y)}${adjacent ? (d ? `, ${Math.abs(d)} ${d > 0 ? 'over' : 'under'} the week before` : ', level with the week before') : ''}</div>` : ''}<canvas id="c-${l}" height="130" style="height:130px" class="tap-chart" data-action="chart-pick" data-lift="${l}" role="img" aria-label="${LIFTNAME[l]} estimated max by week. Tap a dot for that session's details."></canvas>${chartDetail(l)}</div>`;
    }).join('');
    return foldCard('hist-trend', 'Estimated 1RM, week by week', `${gain.length ? `<p class="small trend-gain"><b>Latest 4 weeks against the first 4:</b> ${gain.join(' · ')}</p>` : ''}${trend}<div class="row small muted chart-key"><span><span class="dot" style="background:var(--accent)"></span> weekly average</span><span><span class="dot" style="background:var(--muted)"></span> sessions</span><span>dashed: 1RM over time</span>${weekKey()}</div><p class="small"><b>Tap a dot</b> for its session: each set, the max it implies, how much it counted.</p><p class="small muted">Bigger dots carry more weight. Sets under RPE 6.5 count lightly here and rarely move your 1RM, so the line can sit apart from it; a week with only those gets no average, and a session of only those that reads off the scale is a ring on the chart's edge.</p>`, { dom: 'trend-card', sum: LIFTS.filter(l => latest[l]).map(l => `${LIFTNAME[l]} ~${latest[l]}`).join(' · ') || 'No rated heavy sets yet' });
  }
  // ---------- Training volume, week by week ----------
  // Each pass through the four days is one week of the program: a new week starts when the block, the week number or
  // the kind of week changes, or when the days start again (a second easy week, a week started again after a layoff).
  // Volume load is weight x reps over every working set done on a barbell lift (warm-ups and sets with no rep made
  // left out); accessories are loaded in other units (a stack, a dumbbell each), so they count as sets, not as load.
  let volCache = null;
  function volumeWeeks() {
    let mx = 0; for (const s of state.sessions) mx = Math.max(mx, s.savedAt || s.ts || 0);
    const P = state.program, pos = E.position(state), key = `${state.sessions.length}|${mx}|${P.mesoCount}|${P.blockIdx}|${P.week}|${P.dayIdx}|${P.special ? P.special.type + P.special.weeksLeft : ''}`;
    if (volCache && volCache.st === state && volCache.key === key) return volCache.runs;
    // A pass is one run through the days: it ends when the week changes or a day comes round again. A day logged out of
    // order (a session re-dated in History) is the same pass still, and a skipped day counts as a day of it.
    const runs = []; let g = null, pass = null;
    const endPass = () => { if (g) g.days = pass.seen.size; };
    for (const s of state.sessions) {
      const kind = s.isRest || s.isDeload ? 'off' : s.isTest ? 'test' : '', k = [s.mesoCount, s.blockIdx, s.week, kind].join('|');
      if (!pass || pass.k !== k || pass.seen.has(s.dayIdx)) { endPass(); pass = { k, seen: new Set() }; g = null; }
      pass.seen.add(s.dayIdx);
      if (s.skipped) continue;
      if (!g) runs.push(g = { k, kind, x0: s.ts, x1: s.ts, d0: s.date, d1: s.date, name: weekName(s), n: 0, en: { deficit: 0, surplus: 0 }, load: 0, sets: 0, acc: 0, by: { squat: { sets: 0, load: 0 }, bench: { sets: 0, load: 0 }, deadlift: { sets: 0, load: 0 } } });
      if (s.ts < g.x0) { g.x0 = s.ts; g.d0 = s.date; } if (s.ts >= g.x1) { g.x1 = s.ts; g.d1 = s.date; }
      g.n++; if (s.energy) g.en[s.energy]++;
      for (const e of s.exercises || []) for (const x of e.sets || []) {
        const reps = x.actualReps != null ? x.actualReps : x.reps, w = x.actualW != null ? x.actualW : x.w;
        if (!x.done || x.kind === 'warm' || !(reps > 0)) continue;
        g.sets++;
        const b = e.lift && g.by[e.lift]; if (!b) { g.acc++; continue; }
        b.sets++; if (w > 0) { b.load += w * reps; g.load += w * reps; }
      }
    }
    endPass();
    // The pass the program stands in is still open: its total is not a fall yet. A training week whose pass never
    // reached all four days (split by an early deload, started again after time off, ended by "Deload now") is a part
    // of a week: shown, but never compared as a whole one.
    const nowK = [P.mesoCount, P.blockIdx, P.week, pos.rest || pos.isDeload ? 'off' : pos.isTest ? 'test' : ''].join('|');
    if (g && g.k === nowK && P.dayIdx > 0) g.open = true;
    for (const r of runs) { if (!r.kind && !r.open && r.days < E.DAYS.length) r.part = true; r.energy = r.en.deficit === r.n ? 'in a deficit' : r.en.surplus === r.n ? 'in a surplus' : r.en.deficit ? 'partly in a deficit' : r.en.surplus ? 'partly in a surplus' : ''; }
    runs.forEach((r, i) => { r.i = i; r.x = (r.x0 + r.x1) / 2; });
    volCache = { st: state, key, runs };
    return runs;
  }
  const kLb = (v) => v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v));
  const pctOf = (a, b) => { const d = Math.round((a / b - 1) * 100); return d ? `${Math.abs(d)}% ${d > 0 ? 'up' : 'down'}` : 'level'; };
  // A scale from zero to a round number above the largest value, in four equal steps (whole numbers for a count).
  function niceTop(v, whole) { const x = Math.max(v, whole ? 4 : 1) / 4, p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return 4 * p * (whole && p < 10 ? [1, 2, 3, 4, 5, 10] : [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10]).find(s => m <= s + 1e-9); }
  const VOL_AVG_FROM = 8; // whole training weeks before the four-week average is drawn (and the latest four are compared with the four before)
  function volumeCard() {
    const runs = volumeWeeks();
    if (!runs.length) return foldCard('hist-vol', 'Training volume, week by week', '<p class="empty">No sessions yet. Each week\'s sets and barbell load will show here.</p>', { dom: 'vol-card', sum: 'No sessions yet' });
    const full = runs.filter(r => !r.kind && !r.open && !r.part); // finished, whole training weeks: the ones worth comparing
    let head = '';
    if (full.length >= VOL_AVG_FROM) { const avg = (a, f) => a.reduce((n, r) => n + r[f], 0) / a.length, a = full.slice(-4), b = full.slice(-8, -4); if (avg(b, 'load') > 0 && avg(b, 'sets') > 0) head = `<p class="small trend-gain"><b>Latest 4 training weeks against the 4 before:</b> load ${pctOf(avg(a, 'load'), avg(b, 'load'))} \u00b7 sets ${pctOf(avg(a, 'sets'), avg(b, 'sets'))}</p>`; }
    const sel = ui.volSel != null ? runs.find(r => r.x0 === ui.volSel) || null : null, r = sel || runs[runs.length - 1];
    const prev = !r.kind && !r.part ? full.filter(q => q.i < r.i).pop() : null;
    const cmp = r.open ? `Week in progress: ${r.n} of ${E.DAYS.length} sessions so far.`
      : r.kind === 'off' ? 'A light week on purpose: about half the sets, at reduced loads.' : r.kind === 'test' ? 'A test week: singles and a few back-off sets.'
      : r.part ? 'Part of a week: it was split or cut short (an early deload, a restart after time off), so it is not compared.'
      : prev && prev.load > 0 && prev.sets > 0 ? `Against ${esc(prev.name)}, the training week before: load ${pctOf(r.load, prev.load)}, ${r.sets === prev.sets ? 'the same sets' : `${Math.abs(r.sets - prev.sets)} ${r.sets > prev.sets ? 'more' : 'fewer'} set${Math.abs(r.sets - prev.sets) === 1 ? '' : 's'}`}.` : '';
    const row = (name, sets, load, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${name}</td><td class="num">${sets}</td><td class="num">${load == null ? '<span class="muted">\u2013</span>' : Math.round(load).toLocaleString('en-US')}</td></tr>`;
    const dates = r.d0 === r.d1 ? histDate(r.d0) : `${histDate(r.d0)} \u2013 ${histDate(r.d1)}`;
    const detail = `<div class="pt-card vol-detail" role="region" aria-label="Volume of the week picked">
      <div class="pt-head"><div class="pt-title"><b>${esc(r.name)}</b><span class="small muted">${dates} \u00b7 ${r.n} session${r.n === 1 ? '' : 's'}${r.energy ? ` \u00b7 ${r.energy}` : ''}</span></div>${sel ? '<button class="btn icon sm quiet" data-action="vol-close" aria-label="Back to the latest week"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' : ''}</div>
      <div class="tablewrap"><table class="vol-t"><tr><th>Lifts</th><th class="num">Sets</th><th class="num">Load (lb)</th></tr>${LIFTS.map(l => row(LIFTNAME[l], r.by[l].sets, r.by[l].load)).join('')}${row('Accessories', r.acc, null)}${row('Total', r.sets, r.load, 'vol-total')}</table></div>
      ${cmp ? `<p class="small muted">${cmp}</p>` : ''}
      <div class="btnrow pt-nav"><button class="btn sm" data-action="vol-step" data-dir="-1" ${r.i === 0 ? 'disabled' : ''} aria-label="Earlier week">\u2039 Earlier</button><span class="small muted num pt-pos" data-w="${'0'.repeat(String(runs.length).length)} of ${runs.length}">${r.i + 1} of ${runs.length}</span><button class="btn sm" data-action="vol-step" data-dir="1" ${r.i === runs.length - 1 ? 'disabled' : ''} aria-label="Later week">Later \u203a</button></div>
    </div>`;
    const lastFull = full[full.length - 1], sumR = lastFull || runs[runs.length - 1];
    const cv = (id, h, what) => `<canvas id="${id}" height="${h}" style="height:${h}px" class="tap-chart" data-action="vol-pick" role="img" aria-label="${what} for each week of the program. Tap a week for its numbers."></canvas>`;
    return foldCard('hist-vol', 'Training volume, week by week', `${head}
      <div class="stack"><div class="row between"><b>Barbell load</b><span class="small muted">weight \u00d7 reps, lb</span></div>${cv('c-vol-load', 130, 'Barbell volume load')}</div>
      <div class="stack"><div class="row between"><b>Working sets</b><span class="small muted">every exercise</span></div>${cv('c-vol-sets', 110, 'Working sets')}</div>
      <div class="row small muted chart-key">${full.length >= VOL_AVG_FROM ? '<span><span class="dot" style="background:var(--accent)"></span> 4-week average of training weeks</span><span><span class="dot" style="background:var(--muted)"></span> each week</span>' : '<span><span class="dot" style="background:var(--accent)"></span> one week of the program</span>'}${runs.some(q => q.open) ? `<span><span class="dot ring${full.length >= VOL_AVG_FROM ? ' grey' : ''}"></span> week in progress</span>` : ''}${weekKey()}</div>${detail}
      <p class="small"><b>Tap a week</b> on either chart for its sets and load by lift.</p><p class="small muted">Load counts every working set done on a barbell lift (the press with the bench, the hinge variation with the deadlift); warm-ups are left out. Accessories count as sets only: a stack and a dumbbell are not the bar's pounds.</p>`, { dom: 'vol-card', sum: `${sumR === lastFull ? 'Last full week' : esc(sumR.name)}: ${kLb(sumR.load)} lb \u00b7 ${sumR.sets} sets` });
  }
  function drawVolume(marks) {
    const cvL = $('#c-vol-load'), cvS = $('#c-vol-sets'); if (!cvL || !cvS) return;
    const runs = volumeWeeks(), sel = ui.volSel != null ? runs.find(r => r.x0 === ui.volSel) || null : null;
    // Once eight whole training weeks are logged, the line to read is their four-week average (deloads every few weeks
    // turn the weekly line into a zigzag over a year): it is drawn in the accent, and the weeks themselves go grey.
    const full = runs.filter(r => !r.kind && !r.open && !r.part), trend = full.length >= VOL_AVG_FROM;
    const draw = (cv, f, fmt, whole) => {
      const pts = runs.map(r => ({ x: r.x, y: r[f], open: !!r.open }));
      const avg = trend ? full.map((r, i) => i >= 3 ? { x: r.x, y: (full[i][f] + full[i - 1][f] + full[i - 2][f] + full[i - 3][f]) / 4 } : null).filter(Boolean) : [];
      return lineChart(cv, trend ? [{ pts, color: cssVar('--muted'), faint: true, dots: pts.length <= 52 }, { pts: avg, color: cssVar('--accent') }] : [{ pts, color: cssVar('--accent'), dots: pts.length <= 52 }], { min: 0, max: niceTop(Math.max(...pts.map(p => p.y)) * 1.08, whole), marks, fmt, sel: sel ? pts[sel.i] : null, selFmt: fmt, selColor: cssVar('--accent') });
    };
    const m = draw(cvL, 'load', kLb); draw(cvS, 'sets', (v) => String(Math.round(v)), true);
    chartHits.vol = m ? runs.map(r => ({ x0: r.x0, px: m.X(r.x) })) : [];
  }
  function redrawVolume() {
    const card = document.getElementById('vol-card');
    if (!card) { render(); return; }
    const tmp = document.createElement('div'); tmp.innerHTML = volumeCard();
    const fresh = tmp.querySelector('#vol-card'); if (!fresh) { render(); return; }
    card.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
    card.replaceWith(fresh);
    drawCharts('vol');
    if (anchor) { let el = document.querySelector(anchor.sel), was = anchor.top; if (!el) { el = document.querySelector(anchor.fallback); was = anchor.fallbackTop; } if (el) { const dy = el.getBoundingClientRect().top - was; if (Math.abs(dy) >= 1) scroller().scrollTop += dy; } anchor = null; }
  }
  function renderHistory() {
    const done = state.sessions.filter(s => !s.skipped).slice().reverse();
    return FOLD_ALL + trendCard() + bestCard() + volumeCard()
      + foldCard('hist-ready', 'Readiness', `<canvas id="c-ready" height="140" style="height:140px" role="img" aria-label="Readiness by session, 0 to 100: green from ${E.TUNE.readiness.green}, yellow from ${E.TUNE.readiness.yellow}."></canvas><div class="row small muted chart-key"><span><span class="dot" style="background:var(--accent)"></span> weekly average</span><span><span class="dot" style="background:var(--muted)"></span> sessions</span>${weekKey()}</div>`, { sum: (() => { const r = done.find(s => s.readiness); return r ? `Latest ${r.readiness.score}` : 'No check-ins yet'; })() })
      + foldCard('hist-sessions', 'Sessions', `${done.length ? (ui.histAll ? done : done.slice(0, 60)).map((s, i) => `<details class="session-item" style="display:block" data-id="${s.id}" ${ui.histOpen && ui.histOpen[s.id] ? 'open' : ''}><summary class="hist-row"><span class="hist-main"><b>${esc(s.dayName)}</b><span class="muted small">${histDate(s.date)} · ${esc(weekName(s))}${s.mode && s.mode !== 'full' ? ' · ' + E.MODES[s.mode].label : ''}${s.energy ? ' · ' + s.energy : ''}</span></span><span class="hist-ready">${s.readiness ? `<span class="pill ${s.readiness.color}" title="Readiness">${s.readiness.score}</span>` : '<span class="muted small" aria-label="No check-in">–</span>'}</span><span class="hist-diff">${s.post && s.post.difficulty ? `<span class="pill">${DIFF[s.post.difficulty]}</span>` : ''}</span></summary><div class="hist-body">${ui.histOpen && ui.histOpen[s.id] ? histBody(s) : ''}</div></details>`).join('') : '<p class="empty">No sessions yet. Your first check-in is on Today.</p>'}
        ${done.length > 60 && !ui.histAll ? `<button class="btn sm" data-action="hist-all">Show all ${done.length}</button>` : ''}`, { sum: done.length ? `${done.length} logged, latest ${histDate(done[0].date)}` : 'None yet' });
  }
  // ---------- Editing a logged session ----------
  function startEdit(id) {
    if (state.current) { toast('Finish or discard the open session first'); return; }
    const sess = state.sessions.find(x => x.id === id); if (!sess || sess.skipped) return;
    let copy; try { copy = JSON.parse(JSON.stringify(sess)); } catch (e) { return; }
    copy.phase = 'edit'; copy.editOf = sess.id; copy.editDate = sess.date;
    copy.skippedSlots = Array.isArray(copy.skippedSlots) ? copy.skippedSlots : [];
    copy.post = copy.post || { difficulty: 0 }; copy.notes = copy.notes || '';
    state.current = copy; ui.confirm = null; ui.checkin = null; ui.backfill = null; view = 'today'; ui.lastEi = null; ui.openWarm = {}; ui.editSets = {}; ui.lastDeleted = null;
    copy.exercises.forEach(e => { e.fold = 'open'; }); // an edit starts with everything visible
    save(); render(); scrollToY(0);
  }
  function applyEditField(t) {
    const s = state.current; if (!s || s.phase !== 'edit') return;
    const k = t.dataset.edit;
    if (k === 'date') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) s.editDate = t.value; }
    clearTimeout(editSaveTimer); editSaveTimer = setTimeout(() => Store.saveLocal(state), 400);
  }
  let editSaveTimer = null;
  function editSig(x) { return JSON.stringify({ d: x.editDate || x.date, sk: x.skippedSlots || [], p: x.post ? x.post.difficulty : 0, c: x.cardio ? [x.cardio.min || 0, x.cardio.watts || null] : [0, null], n: x.notes || '', e: (x.exercises || []).map(e => [e.ex, (e.sets || []).map(y => [y.kind, y.done ? 1 : 0, y.actualW, y.actualReps, y.rpe])]) }); }
  function openSessionsCard() { if (isFolded('hist-sessions')) { folds['hist-sessions'] = false; saveFolds(); } }
  function showSessionInHistory(id) { // every jump to a session: open its row (so it is built) before the render
    openSessionsCard();
    ui.histOpen = ui.histOpen || Object.create(null); ui.histOpen[id] = 1; // no prototype: a session id such as "constructor" must not read as open (R1-01)
    if (state.sessions.filter(s => !s.skipped).reverse().findIndex(s => s.id === id) >= 60) ui.histAll = true; // past the first 60 rows
    render();
    // Rows off screen skip their layout (content-visibility) and stand in at an estimated height, so the row's place is not
    // where it ends up once the rows around it are drawn (it landed up to 166 px off, above the top): lay every row out for
    // the jump and keep that for two frames, until each row's real height is remembered (also for scrolling up afterwards).
    const main = $('#main'); main.classList.add('cv-all');
    const el = document.querySelector(`.session-item[data-id="${id}"]`), sc = scroller();
    scrollToY(el ? sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8 : 0);
    requestAnimationFrame(() => requestAnimationFrame(() => main.classList.remove('cv-all')));
  }
  function cancelEdit(force) {
    const s = state.current; if (!s) return;
    const orig = state.sessions.find(x => x.id === s.editOf);
    if (!force && orig && editSig(orig) !== editSig(s)) { ui.confirm = 'cancel-edit'; render(); return; }
    const id = s.editOf; state.current = null; ui.confirm = null; view = 'history'; save(); showSessionInHistory(id);
  }
  function saveEdit() {
    const s = state.current; if (!s || s.phase !== 'edit') return;
    const P = state.program;
    const idx = state.sessions.findIndex(x => x.id === s.editOf); if (idx < 0) { state.current = null; save(); render(); return; }
    const original = state.sessions[idx];
    const dEl = $('#edit-date'); const newDate = dEl && /^\d{4}-\d{2}-\d{2}$/.test(dEl.value) ? dEl.value : (s.editDate || s.date);
    if (newDate > todayISO()) { toast('The date cannot be in the future'); return; }
    const nEl = $('#sess-notes'); if (nEl) s.notes = nEl.value.slice(0, 1000);
    // Every tick in the editor is "as logged": a set left unticked is one that was not done.
    s.exercises.forEach(e => e.sets.forEach(x => { if (x.done && x.actualReps == null) x.actualReps = x.reps; if (x.done && x.actualW == null && x.w != null) x.actualW = x.w; }));
    if (newDate !== s.date) { s.date = newDate; s.ts = editTs(s.id, original.ts || 0, newDate); }
    s.exercises.forEach(e => { delete e.fold; e.sets.forEach(x => { delete x.doneAt; delete x.timerSrc; }); }); delete s.lastEi;
    delete s.phase; delete s.editOf; delete s.editDate; delete s.startedAt; delete s.finishedAt; delete s.setLightRest;
    s.edited = true; s.calibrated = true; s.savedAt = Date.now();
    snapshot(`Edited ${s.dayName} (${fmtDate(s.date)})`, { removeSessionId: s.id, restoreSession: original });
    state.sessions[idx] = s; state.sessions.sort((a, b) => (a.ts || 0) - (b.ts || 0)); Store.pushSession(s);
    state.current = null; view = 'history';
    const lines = [`${s.dayName} (${fmtDate(s.date)}) edited.`];
    const sig = (x) => JSON.stringify({ d: x.date, sk: x.skippedSlots || [], p: x.post ? x.post.difficulty : 0, e: (x.exercises || []).map(e => [e.ex, (e.sets || []).map(y => [y.kind, y.done ? 1 : 0, y.actualW, y.actualReps, y.rpe])]) });
    if (sig(original) !== sig(s)) { // nothing to explain when only the notes or cardio changed
      if (s.isDeload || s.isRest) lines.push('Deload and easy-week sessions leave the maxes alone.');
      else if (s.isTest) lines.push(inBlock(s) ? 'A test sets the maxes once, when the test week ends: the edited singles count then.' : 'A test sets the maxes once, at its end, so this edit leaves them alone.'); // before the week ends, mesoReview reads the edited singles
      else if (!readForMaxes(s) && !readForMaxes(original)) lines.push('It predates the last max reset, so the maxes stay.'); // a date moved out of the block still re-reads it, without the session
      else lines.push(...recalibrateBlock(sessionsOfWeek().some(x => x.id === s.id) ? "This week's review will use the fix." : 'Set counts and flags from past reviews stay.'));
      lines.forEach(addLog); state.lastReport = { title: 'Session edited', lines };
    }
    if (sig(original) !== sig(s)) { const acc = reAccessories(s, original); if (acc.length) { acc.forEach(addLog); state.lastReport.lines = state.lastReport.lines.concat(acc); } }
    save(); showSessionInHistory(s.id); toast('Session updated');
  }
  // An accessory's next weight came from the session that was just edited or deleted (orig: as it was before an edit), or
  // the edit is what gives it one, and no later full session has used the exercise: work it out again from what the log now
  // says. A weight set by hand since (updated: null) stays, and light, deload, easy and test days decide nothing when a full
  // one has. An exercise in two slots of the day is read from the one it was done in.
  function reAccessories(sess, orig) {
    const out = [], P = state.program, date = (orig || sess).date, reduced = (x) => x.isDeload || x.isRest || x.isTest || x.mode === 'light';
    const used = (x, ex) => !x.skipped && x.id !== sess.id && (x.exercises || []).some(y => y.ex === ex && !(x.skippedSlots || []).includes(y.slotKey) && (y.sets || []).some(z => z.done));
    const setsOf = (y) => JSON.stringify((y && y.sets || []).map(z => [z.kind, !!z.done, z.actualW, z.actualReps, z.rpe]));
    // goal: the reps to aim for; a session from before a layoff restart does not bring back the ones it cleared (an early deload or an easy week clears none)
    const rec = (weight, x, y, goal) => {
      const low = y.repRange ? y.repRange[0] : 0, r = { weight, updated: x.date }; if (low > 0) { r.reps = low; if (goal > low && !((x.ts || 0) <= (P.blockSince || 0))) r.goal = goal; } return r; };
    const nextFrom = (x, y) => { // the weight a logged exercise leads to; a deliberate edit gets no typo check
      const p = reduced(x) ? null : E.accessoryProgress(state, { load: y.load, repRange: y.repRange, prevW: null, prevSuspect: null, cut: y.cut, del: y.del, sets: y.sets.map(z => ({ kind: z.kind, done: z.done, w: z.actualW != null ? z.actualW : z.w, reps: z.reps, actualReps: z.actualReps, rpe: z.rpe, okW: z.okW })) });
      if (p) return rec(p.weight, x, y, p.goal);
      const d = y.sets.find(z => z.done && z.actualW > 0); // the first weight, as completeSession takes a starting weight (C1P7-02)
      return d ? { weight: d.actualW, updated: x.date } : null;
    };
    for (const e of sess.exercises || []) {
      if (e.lift || e.load === 'bw' || (sess.skippedSlots || []).includes(e.slotKey)) continue;
      const did = (y) => (y.sets || []).some(z => z.done), w = e.sets.find(z => z.kind === 'work'); if (!did(e) && sess.exercises.some(y => y !== e && y.ex === e.ex && did(y))) continue;
      const a = state.acc[e.ex], changed = !!orig && setsOf((orig.exercises || []).find(y => y.slotKey === e.slotKey)) !== setsOf(e);
      const byHand = a && !a.updated && !(changed && !reduced(sess) && !(a.reps > 0) && w && w.w === a.weight); // set by hand, unless this very day was planned with it
      if (a ? byHand || (a.updated && a.updated !== date && (!changed || reduced(sess))) : !changed) continue;
      const ts = sess.ts || 0, later = state.sessions.filter(x => (x.ts || 0) > ts && used(x, e.ex)), olders = state.sessions.filter(x => (x.ts || 0) < ts && used(x, e.ex));
      if (later.some(x => !reduced(x))) continue;
      const older = olders.filter(x => !reduced(x)).pop(); let next = orig && !(reduced(sess) && older) ? nextFrom(sess, e) : null;
      // not lifted that day after all: the weight and reps that day was planned with are the ones it started from
      if (!next) {
        next = reduced(sess) ? older && nextFrom(older, older.exercises.find(y => y.ex === e.ex)) : w && w.w > 0 ? Object.assign(rec(w.w, sess, e, w.reps), { updated: orig ? sess.date : older ? older.date : null }) : null;
        // only a lighter day's sets left to go on: keep what is there
        if (!next && later.length) continue;
      }
      if (next) state.acc[e.ex] = next; else delete state.acc[e.ex];
      const now = next ? next.weight : null; if (now !== (a ? a.weight : null)) out.push(now != null ? `${e.name}: next time ${now}.` : `${e.name}: pick a new starting weight next time.`);
    }
    return out;
  }
  // After an edit inside the current block: put the maxes back to where the block started and
  // re-read every session of the block in date order, so the edit lands exactly as if it had been
  // logged that way. Set counts and flags from past weekly reviews are left as they were.
  function recalibrateBlock(note) {
    const P = state.program, out = [];
    if (state.settings.autoCalibrate === false) return ['Auto-calibration is off, so the maxes are unchanged.'];
    const before = {}; LIFTS.forEach(l => { before[l] = state.lifts[l].oneRM; });
    for (const l of LIFTS) { const L = state.lifts[l]; if (!(L.blockStartRM > 0)) return ['No block start on record for the maxes, so they are unchanged.']; }
    E.resetRatiosToBase(state); // the variations' ratios are re-read with the maxes
    for (const l of LIFTS) { const L = state.lifts[l]; E.applyTM(state, l, L.blockStartRM); L.est = L.estAtBlockStart != null ? L.estAtBlockStart : null; L.upKey = null; L.dropKey = null; L.lbHits = 0; L.lbKey = null; L.easyRun = 0; L.easyKey = null; if (L.ratedAtBlockStart != null) L.rated = L.ratedAtBlockStart; }
    P.calibDrops = {}; P.fatigueBase = {};
    const sessions = state.sessions.filter(s => inBlock(s) && !s.skipped && (s.ts || 0) > (P.calibBaseTs || 0)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    for (const sess of sessions) { calibrateSession(sess); Store.pushSession(sess); }
    const moved = LIFTS.filter(l => state.lifts[l].oneRM !== before[l]);
    out.push(moved.length ? `Maxes re-read from this block's ${sessions.length} session${sessions.length === 1 ? '' : 's'}: ${moved.map(l => `${LIFTNAME[l]} ${before[l]} -> ${state.lifts[l].oneRM}`).join(', ')}.` : `Maxes re-read from this block's ${sessions.length} session${sessions.length === 1 ? '' : 's'}: unchanged.`);
    if (note) out.push(note);
    return out;
  }
  // Calibrates the maxes from one session and keeps, on the session, what that did (History shows it).
  function calibrateSession(sess) {
    const before = {}; LIFTS.forEach(l => { before[l] = state.lifts[l].oneRM; });
    const lines = E.calibrate(state, sess); sess.calibrated = true; touchSession(sess);
    // Each variation keeps the multiplier it was read with (the lifter's own ratio, when it differs from the catalog's), so History reads the session as calibration did.
    for (const e of sess.exercises || []) { if (!e || !E.EX[e.ex] || !E.EX[e.ex].tm || e.pctTM == null) continue; const m = Math.round(E.multOf(state, e.ex) * 10000) / 10000; if (m !== E.EX[e.ex].mult) e.mult = m; else delete e.mult; }
    sess.calib = {}; LIFTS.forEach(l => { sess.calib[l] = [before[l], state.lifts[l].oneRM]; });
    if (lines.length) sess.calibLines = lines.slice(0, 6); else delete sess.calibLines;
    return lines;
  }
  let cssCache = null; // one getComputedStyle per chart draw, not one per colour
  function cssVar(n) { if (!cssCache) cssCache = { cs: getComputedStyle(document.documentElement), v: {} }; if (!(n in cssCache.v)) cssCache.v[n] = cssCache.cs.getPropertyValue(n).trim(); return cssCache.v[n]; }
  function tsISO(ts) { return todayISO(new Date(ts)); }
  // Per-session max estimates (confidence-weighted) and their weekly averages.
  let estCache = null; // { st, key, by: { lift: points } }: one pass per change of the log, not per draw
  function sessionEsts(lift) {
    let mx = 0; for (const s of state.sessions) mx = Math.max(mx, s.savedAt || s.ts || 0);
    const key = `${state.sessions.length}|${mx}|${LIFTS.map(l => state.lifts[l].oneRM).join(',')}`;
    if (!estCache || estCache.st !== state || estCache.key !== key) estCache = { st: state, key, by: {} };
    if (estCache.by[lift]) return estCache.by[lift];
    const out = [];
    // Every rated set shows on the chart (RPE 4 and up, low ratings weighted low); a wide clamp
    // around the current max keeps one mistyped weight from flattening the whole scale.
    const ref = state.lifts[lift].oneRM;
    for (const s of state.sessions) { if (s.skipped || s.isDeload || s.isRest) continue; const r = E.sessionEstimate(s, lift, ref, { minRpe: 4, clamp: [0.5, 1.5] }); if (r) out.push({ x: s.ts, y: r.est, conf: r.conf, id: s.id, firm: !!E.sessionEstimate(s, lift, ref, { clamp: [0.5, 1.5] }) }); }
    return (estCache.by[lift] = out);
  }
  function weekStart(ts) { const d = new Date(ts); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.getTime(); }
  function weeklyEst(lift) {
    const by = {};
    for (const p of sessionEsts(lift)) { const k = weekStart(p.x); by[k] = by[k] || { n: 0, d: 0, c: 0, firm: false }; by[k].n += p.y * p.conf; by[k].d += p.conf; by[k].c++; by[k].firm = by[k].firm || p.firm; }
    // A week of easy sets only (all under the RPE 6.5 the calibration reads) gets no average: a test week's light squat
    // triple at RPE 5 alone read 117 under the max and headed the card as "this week ~254 (-117)" (C1P8-03). Its dot stays.
    return Object.keys(by).map(Number).filter(k => by[k].firm).sort((a, b) => a - b).map(k => ({ x: k + 3.5 * 864e5, y: by[k].n / by[k].d, wk: k, count: by[k].c }));
  }
  const chartHits = {}; // lift -> [{ id, px, py }] in CSS pixels of its canvas
  // Only the trend card is rebuilt for a chart tap; the session list and the readiness chart stay.
  // keepH (a step with Earlier / Later): the details never get shorter while you step, so at the top of History, where
  // no scroll can hold the tapped button, neither it nor the chart moves; its buttons sit at the card's foot (A15-R3-02).
  // A pick or Close starts afresh.
  function redrawTrend(keepH) {
    const card = document.getElementById('trend-card');
    if (!card) { render(); return; }
    const old = keepH ? card.querySelector('.pt-card') : null, minH = old ? old.getBoundingClientRect().height : 0;
    const tmp = document.createElement('div'); tmp.innerHTML = trendCard();
    const fresh = tmp.querySelector('#trend-card'); if (!fresh) { render(); return; }
    card.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
    card.replaceWith(fresh);
    if (minH > 0) { const pc = fresh.querySelector('.pt-card'); if (pc) pc.style.minHeight = minH + 'px'; }
    drawCharts('trend'); // first: the anchor must measure the final layout
    if (anchor) { let el = document.querySelector(anchor.sel), was = anchor.top; if (!el) { el = document.querySelector(anchor.fallback); was = anchor.fallbackTop; } if (el) { const dy = el.getBoundingClientRect().top - was; if (Math.abs(dy) >= 1) scroller().scrollTop += dy; } anchor = null; }
  }
  // The 1RM as it stood over time, from what each calibrated session records (the max going in and coming out),
  // ending at today's: a test, a layoff cut or a max set by hand shows as a step at the next session. null with no record.
  function maxSteps(lift, lastX) {
    const pts = [];
    for (const s of state.sessions) {
      const c = !s.skipped && s.calib && s.calib[lift]; if (!c) continue;
      for (const y of c) if (!pts.length || pts[pts.length - 1].y !== y) pts.push({ x: s.ts, y });
    }
    if (!pts.length) return null;
    pts.push({ x: Math.max(lastX || 0, pts[pts.length - 1].x), y: state.lifts[lift].oneRM });
    return pts;
  }
  function drawCharts(only) { // only: 'trend' or 'vol' redraws that card's charts alone
    cssCache = null;
    const ready = [], runs = weekRuns(), marks = runs.filter(g => g.kind); // deload, easy and test weeks, shaded on every chart (C1P8-D01)
    for (const s of state.sessions) if (!s.skipped && s.readiness) ready.push({ x: s.ts, y: s.readiness.score });
    // Each program week's average, the number its review read. A calendar week is not that: the program's week starts
    // on whatever day its first session falls, so a Monday-to-Sunday average mixed two of them (C1P8-03).
    const readyWk = runs.filter(g => g.n).map(g => ({ x: g.sx / g.n, y: g.sum / g.n }));
    if (only !== 'trend') drawVolume(marks);
    if (only === 'vol') return;
    for (const l of LIFTS) {
      const sess = sessionEsts(l), weekly = weeklyEst(l);
      const sel = ui.chartSel && ui.chartSel.lift === l ? sess.find(p => p.id === ui.chartSel.id) || null : null;
      const selWk = sel ? weekly.find(w => w.wk === weekStart(sel.x)) || null : null;
      const steps = sess.length ? maxSteps(l, sess[sess.length - 1].x) : null;
      const m = lineChart($('#c-' + l), [{ pts: sess, color: cssVar('--muted'), dots: true, noline: true, faint: true, sized: true }, { pts: weekly, color: cssVar('--accent'), dots: weekly.length <= 52 }].concat(steps ? [{ pts: steps, color: cssVar('--fg'), step: true, nodots: true, nolabel: true }] : []), { hline: steps ? null : state.lifts[l].oneRM, hlineColor: cssVar('--fg'), sel, selWk, selColor: cssVar('--accent'), marks }); // past a year the weekly dots ran into one thick band: the line alone (C1P8-D04)
      chartHits[l] = m ? sess.map(p => ({ id: p.id, px: m.X(p.x), py: m.Y(p.y) })) : [];
    }
    if (!only) lineChart($('#c-ready'), [{ pts: ready, color: cssVar('--muted'), dots: true, noline: true, faint: true }, { pts: readyWk, color: cssVar('--accent'), dots: readyWk.length <= 26 }], { min: 0, max: 100, marks, bands: [[0, E.TUNE.readiness.yellow, cssVar('--bad-soft')], [E.TUNE.readiness.yellow, E.TUNE.readiness.green, cssVar('--warn-soft')], [E.TUNE.readiness.green, 100, cssVar('--good-soft')]] });
  }
  function lineChart(cv, series, opt) {
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 320, H = parseFloat(cv.style.height) || Number(cv.getAttribute('height')); // the height attribute holds H x dpr after a draw
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const all = series.flatMap(s => s.pts);
    const padL = 40, padR = 10, padT = 10, padB = 22;
    ctx.font = '11px ' + cssVar('--body'); ctx.fillStyle = cssVar('--muted'); ctx.strokeStyle = cssVar('--line');
    if (!all.length) { ctx.fillText(opt.hline ? `No logged sets yet. Current 1RM ${opt.hline}.` : 'No data yet', padL, H / 2); return null; }
    // The scale is set by the lines and by sessions with a set the calibration reads. A session of only easy sets
    // (firm: false) does not stretch it: a test week's light triple read 150 under the max and flattened every
    // week after it into a narrow strip. Off the scale, it is drawn as a ring on the chart's edge (C1P8-01).
    const scaled = all.filter(p => p.firm !== false);
    let xs = all.map(p => p.x), ys = (scaled.length ? scaled : all).map(p => p.y).concat(opt.hline ? [opt.hline] : []);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x1 === x0) { x0 -= 864e5 * 3; x1 += 864e5 * 3; }
    let y0 = opt.min != null ? opt.min : Math.min(...ys), y1 = opt.max != null ? opt.max : Math.max(...ys);
    if (opt.min == null) { const r = Math.max(10, (y1 - y0) * 0.15); y0 = Math.floor((y0 - r) / 10) * 10; y1 = Math.ceil((y1 + r) / 10) * 10; if ((y1 - y0) % 20) y1 += 10; } // four steps of a multiple of 5: the labels read 308 and 423 (C1P8-02)
    const X = x => padL + (x - x0) / (x1 - x0) * (W - padL - padR), Yr = y => padT + (1 - (y - y0) / (y1 - y0)) * (H - padT - padB), Y = y => Math.max(padT, Math.min(H - padB, Yr(y)));
    if (opt.bands) for (const [a, b, c] of opt.bands) { ctx.fillStyle = c; ctx.fillRect(padL, Y(b), W - padL - padR, Y(a) - Y(b)); }
    if (opt.marks) for (const m of opt.marks) { // half a day each side of the week's sessions, at least 2 px wide
      const ra = X(m.x0 - 432e5), rb = X(m.x1 + 432e5); if (rb < padL || ra > W - padR) continue;
      const a = Math.max(padL, Math.min(W - padR - 2, ra));
      ctx.globalAlpha = m.kind === 'test' ? 1 : 0.55; ctx.fillStyle = cssVar(m.kind === 'test' ? '--accent-soft' : '--line'); ctx.fillRect(a, padT, Math.max(2, Math.min(W - padR, rb) - a), H - padT - padB); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = cssVar('--muted');
    const ticks = 4, fmt = opt.fmt || ((v) => String(Math.round(v)));
    for (let i = 0; i <= ticks; i++) { const y = y0 + (y1 - y0) * i / ticks; ctx.beginPath(); ctx.moveTo(padL, Y(y)); ctx.lineTo(W - padR, Y(y)); ctx.stroke(); ctx.fillText(fmt(y), 4, Y(y) + 4); }
    const d0 = new Date(x0), d1 = new Date(x1), df = d0.getFullYear() !== d1.getFullYear() ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' }; // across a new year the ends say the year: "Nov 13 ... Nov 26" read as two weeks (C1P7-11)
    ctx.fillText(d0.toLocaleDateString(undefined, df), padL, H - 6); const t = d1.toLocaleDateString(undefined, df); ctx.fillText(t, W - padR - ctx.measureText(t).width, H - 6);
    if (opt.hline != null) { ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = opt.hlineColor || cssVar('--fg'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, Y(opt.hline)); ctx.lineTo(W - padR, Y(opt.hline)); ctx.stroke(); ctx.restore(); }
    for (const s of series) {
      if (!s.pts.length) continue;
      ctx.globalAlpha = s.faint ? 0.45 : 1;
      if (s.step) { ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = s.color; ctx.lineWidth = 1; ctx.beginPath(); s.pts.forEach((p, i) => { if (i) ctx.lineTo(X(p.x), Y(s.pts[i - 1].y)); else ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x), Y(p.y)); }); ctx.stroke(); ctx.restore(); }
      else if (!s.noline) {
        // A last point still open (a week in progress) is joined by a dashed line: it is not a fall yet.
        const n = s.pts.length, solid = n > 1 && s.pts[n - 1].open ? n - 1 : n;
        ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.beginPath(); s.pts.slice(0, solid).forEach((p, i) => i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))); ctx.stroke();
        if (solid < n) { ctx.save(); ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(s.pts[n - 2].x), Y(s.pts[n - 2].y)); ctx.lineTo(X(s.pts[n - 1].x), Y(s.pts[n - 1].y)); ctx.stroke(); ctx.restore(); }
      }
      ctx.fillStyle = s.color;
      // A session dot grows with the weight of its evidence (more and harder sets read bigger).
      if (!s.nodots) s.pts.forEach((p, i) => { if (s.dots || i === s.pts.length - 1) {
        const off = Math.abs(Yr(p.y) - Y(p.y)) > 0.5 || !!p.open; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), off ? 3 : s.sized ? 2.5 + Math.min(2.5, (p.conf || 0) * 0.6) : s.faint ? 2.5 : 3.5, 0, Math.PI * 2);
        if (off) { ctx.globalAlpha = 0.9; ctx.strokeStyle = s.color; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = s.faint ? 0.45 : 1; } else ctx.fill(); } });
      ctx.globalAlpha = 1;
    }
    // The last value's label, drawn after every dot and above the highest one under it, outlined in the card's
    // colour, so level last weeks cannot hide it (A15-R1-04). The chart detail view (opt.sel) draws none.
    if (!opt.sel) for (const s of series) {
      if (s.faint || s.nolabel || !s.pts.length) continue;
      const last = s.pts[s.pts.length - 1], txt = fmt(last.y), tw = ctx.measureText(txt).width, tx = Math.min(W - padR - tw, X(last.x) + 6);
      const under = all.filter(p => X(p.x) >= tx - 6 && X(p.x) <= tx + tw + 6 && Math.abs(Yr(p.y) - Y(p.y)) <= 0.5).map(p => Y(p.y)); // a ring on the edge is not in its way
      const top = Math.min(Y(last.y), ...under), bottom = Math.max(Y(last.y), ...under);
      const ty = top - 7 >= padT + 9 ? top - 7 : Math.min(H - padB - 2, bottom + 16);
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = cssVar('--surface'); ctx.strokeText(txt, tx, ty); ctx.fillStyle = s.color; ctx.fillText(txt, tx, ty); ctx.restore();
    }
    if (opt.sel) {
      const sx = X(opt.sel.x), sy = Y(opt.sel.y), c = opt.selColor || cssVar('--accent');
      ctx.save(); ctx.strokeStyle = c; ctx.globalAlpha = 0.55; ctx.setLineDash([2, 3]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, padT); ctx.lineTo(sx, H - padB); ctx.stroke(); ctx.restore();
      if (opt.selWk) { ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(opt.selWk.x), Y(opt.selWk.y), 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = c; ctx.fillStyle = cssVar('--surface'); ctx.beginPath(); ctx.arc(sx, sy, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 12px ' + cssVar('--body'); const txt = opt.selFmt ? opt.selFmt(opt.sel.y) : '~' + Math.round(opt.sel.y), tw = ctx.measureText(txt).width;
      const tx = Math.min(W - padR - tw, Math.max(padL + 2, sx - tw / 2)), ty = sy - 12 < padT + 10 ? sy + 20 : sy - 12;
      ctx.globalAlpha = 0.92; ctx.fillStyle = cssVar('--surface'); ctx.fillRect(tx - 4, ty - 12, tw + 8, 16); ctx.globalAlpha = 1; // a plate behind the value keeps it legible over dots and lines
      ctx.fillStyle = cssVar('--fg'); ctx.fillText(txt, tx, ty); ctx.restore();
    }
    return { X, Y };
  }
  // The card under a chart for the session picked on it: the sets behind the dot, what each one
  // implied and how much it counted, that week's average, and what the calibration did with it.
  function chartDetail(lift) {
    const sel = ui.chartSel; if (!sel || sel.lift !== lift) return '';
    const pts = sessionEsts(lift), i = pts.findIndex(p => p.id === sel.id);
    const s = i >= 0 ? state.sessions.find(x => x.id === sel.id) : null; if (!s) return '';
    const r = E.sessionEstimate(s, lift, state.lifts[lift].oneRM, { minRpe: 4, clamp: [0.5, 1.5], detail: true }); if (!r) return '';
    const est = Math.round(r.est), counted = r.sets.filter(x => !x.skip), notCounted = r.sets.filter(x => x.skip);
    const read = r.confHigh >= 2 ? 'Strong read' : r.conf >= 1.2 ? 'Fair read' : 'Light read';
    const readWhy = r.confHigh >= 2 ? 'hard sets with a clear RPE' : r.conf >= 1.2 ? 'moderate sets' : 'easy or few sets, so it counts lightly';
    const cb = s.calib && s.calib[lift], refThen = cb ? cb[0] : state.lifts[lift].oneRM, diff = est - refThen;
    const vs = diff === 0 ? `right at the 1RM of ${refThen}` : `${Math.abs(diff)} ${diff > 0 ? 'over' : 'under'} the 1RM of ${refThen}`;
    // Sets grouped by exercise, in the order they were lifted.
    const groups = []; for (const x of counted) { let g = groups[groups.length - 1]; if (!g || g.name !== x.name) groups.push(g = { name: x.name, sets: [] }); g.sets.push(x); }
    const setRow = x => {
      const why = []; if (!x.comp) why.push('variation'); if (x.first) why.push('first set'); if (x.rpe < 7) why.push('easy'); if (x.missed) why.push(x.asTen ? 'missed reps, read as RPE 10' : 'missed reps'); if (x.capped) why.push('capped as an outlier');
      const pct = Math.round(x.wt * 100), tag = x.kind === 'single' ? ' single' : x.kind === 'test' ? ' test' : '';
      return `<div class="pt-set"><span class="num">${x.w} × ${x.reps} @ ${x.rpe}${tag ? `<span class="muted small">${tag}</span>` : ''}</span><span class="num pt-imp">${Math.round(x.implied)}</span><span class="small muted pt-why">${pct === 100 ? 'counts fully' : `counts ${pct}%`}${why.length ? ' · ' + why.join(', ') : ''}</span></div>`;
    };
    const skipBy = {}; notCounted.forEach(x => { skipBy[x.skip] = (skipBy[x.skip] || 0) + 1; });
    const skipText = Object.keys(skipBy).map(k => `${skipBy[k]} ${skipBy[k] === 1 ? 'set' : 'sets'} ${k === 'no RPE' ? 'without an RPE' : k === 'too easy' ? 'under RPE 4' : k === 'too many reps' ? 'over 20 reps' : k === 'reps far over plan' ? 'far over the planned reps' : k === 'looks like a typo' ? 'far from the planned weight (likely typos)' : 'without a weight'}`).join(', ');
    const weekly = weeklyEst(lift), wk = weekStart(s.ts), wi = weekly.findIndex(w => w.wk === wk), w = weekly[wi], pw = wi > 0 ? weekly[wi - 1] : null;
    const adj = w && pw && pw.wk === weekStart(wk - 1), wd = adj ? Math.round(w.y - pw.y) : 0;
    const weekLine = w ? `Week of ${histDate(tsISO(wk))}: average ~${Math.round(w.y)} from ${w.count} session${w.count === 1 ? '' : 's'}${adj ? ` (${wd >= 0 ? '+' : ''}${wd} vs the week before)` : ''}.` : '';
    const calLine = (s.calibLines || []).find(x => x.startsWith(LIFTNAME[lift]));
    const calText = s.isTest ? 'Test day: the max is set from the test at the end of the week.'
      : cb ? (cb[0] !== cb[1] ? `1RM ${cb[0]} → ${cb[1]} after this session.` : `1RM held at ${cb[0]} after this session.`) + (calLine && cb[0] === cb[1] ? ` ${calLine.replace(/^[A-Za-z]+:\s*/, '').replace(/^./, c => c.toUpperCase())}` : '')
      : '';
    const pill = s.readiness ? `<span class="pill ${s.readiness.color}" title="Readiness">${s.readiness.score}</span>` : '';
    return `<div class="pt-card" role="region" aria-label="${LIFTNAME[lift]} session details">
      <div class="pt-head"><div class="pt-title"><b>${esc(s.dayName)}</b><span class="small muted">${histDate(s.date, true)} · ${esc(weekName(s))}${s.mode && s.mode !== 'full' ? ' · ' + E.MODES[s.mode].label : ''}</span></div>${pill}<button class="btn icon sm quiet" data-action="chart-close" data-lift="${lift}" aria-label="Close details"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="pt-big"><span class="pt-num num">~${est}</span><span class="small muted">estimated ${LIFTNAME[lift].toLowerCase()} max from this session, ${vs}</span></div>
      <div class="small"><b>${read}</b> <span class="muted">(${readWhy}): ${counted.length} rated set${counted.length === 1 ? '' : 's'}${s.post && s.post.difficulty ? `, felt ${FELT[s.post.difficulty]}` : ''}.</span></div>
      ${groups.map(g => `<div class="pt-ex"><div class="tiny">${esc(g.name)}</div>${g.sets.map(setRow).join('')}</div>`).join('')}
      ${skipText ? `<p class="small muted">Not counted: ${skipText}.</p>` : ''}
      ${weekLine ? `<p class="small muted">${weekLine}</p>` : ''}${calText ? `<p class="small">${esc(calText)}</p>` : ''}
      <div class="btnrow pt-nav"><button class="btn sm" data-action="chart-step" data-lift="${lift}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Earlier session">‹ Earlier</button><span class="small muted num pt-pos" data-w="${'0'.repeat(String(pts.length).length)} of ${pts.length}">${i + 1} of ${pts.length}</span><button class="btn sm" data-action="chart-step" data-lift="${lift}" data-dir="1" ${i === pts.length - 1 ? 'disabled' : ''} aria-label="Later session">Later ›</button><button class="btn sm quiet" data-action="chart-open" data-id="${s.id}">Full session</button></div>
    </div>`;
  }

  // ---------- Settings ----------
  function renderSettings() {
    const s = state.settings;
    const lastBak = state.lastBackupAt ? new Date(state.lastBackupAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '', since = sessionsSinceBackup();
    const accKeys = Object.keys(state.acc).filter(k => !(E.EX[k] && E.EX[k].load === 'bw'));
    return FOLD_ALL + foldCard('set-maxes', 'Maxes', `<div class="grid3">${LIFTS.map(l => `<label class="f">${LIFTNAME[l]} 1RM<input id="set-1rm-${l}" type="number" inputmode="decimal" data-setting="1rm:${l}" value="${ui.pendingMax && ui.pendingMax.l === l ? ui.pendingMax.v : state.lifts[l].oneRM}"></label>`).join('')}</div>
        ${ui.pendingMax ? `<div class="callout warn">${LIFTNAME[ui.pendingMax.l]} 1RM ${state.lifts[ui.pendingMax.l].oneRM} → ${ui.pendingMax.v}? A ${Math.round(Math.abs(ui.pendingMax.v / state.lifts[ui.pendingMax.l].oneRM - 1) * 100)}% change; calibration restarts from it.<div class="btnrow" style="margin-top:8px"><button class="btn sm primary" data-action="max-apply">Set ${ui.pendingMax.v}</button><button class="btn sm" data-action="max-cancel">Keep ${state.lifts[ui.pendingMax.l].oneRM}</button></div></div>` : ''}
        <div class="grid2">
        <label class="f">Your squat<select id="set-sq" data-setting="squatStyle"><option value="lowbar" ${s.squatStyle !== 'highbar' ? 'selected' : ''}>Low-bar</option><option value="highbar" ${s.squatStyle === 'highbar' ? 'selected' : ''}>High-bar</option></select></label>
        <label class="f">Your deadlift<select id="set-dl" data-setting="deadliftStyle"><option value="conventional" ${s.deadliftStyle !== 'sumo' ? 'selected' : ''}>Conventional</option><option value="sumo" ${s.deadliftStyle === 'sumo' ? 'selected' : ''}>Sumo</option></select></label>
        </div>
        <label class="f">Training Max %<select id="set-tm" data-setting="tmPct"><option value="0.85" ${s.tmPct == 0.85 ? 'selected' : ''}>85%</option><option value="0.875" ${s.tmPct == 0.875 ? 'selected' : ''}>87.5%</option><option value="0.9" ${s.tmPct == 0.9 ? 'selected' : ''}>90%</option><option value="0.925" ${s.tmPct == 0.925 ? 'selected' : ''}>92.5%</option></select></label>
        <p class="small muted" id="tm-line">${esc(tmLine())}</p>
        <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="set-cal" data-setting="autoCalibrate" ${s.autoCalibrate !== false ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Calibrate maxes from my sets <span class="muted small" style="font-weight:500">(down at once, up slowly)</span></span></label>`, { sum: LIFTS.map(l => `${LIFTNAME[l]} ${state.lifts[l].oneRM}`).join(' · ') })
      + foldCard('set-equip', 'Equipment', `<div class="grid2"><label class="f">Bar weight (lb)<input id="set-bar" type="number" inputmode="decimal" data-setting="barWeight" value="${s.barWeight}"></label><label class="f">Dumbbell step (lb)<select id="set-dbi" data-setting="dbIncrement"><option value="2.5" ${s.dbIncrement == 2.5 ? 'selected' : ''}>2.5</option><option value="5" ${s.dbIncrement == 5 ? 'selected' : ''}>5</option></select></label></div>
        <div class="stack"><span class="tiny">Plates per side</span><div class="chips">${[55, 45, 35, 25, 15, 10, 5, 2.5, 1.25].map(p => `<button data-action="set-plate" data-p="${p}" aria-pressed="${s.plates.includes(p)}">${p}</button>`).join('')}</div></div>
        <div class="stack"><span class="tiny">Accessory working weights</span><div class="tablewrap"><table class="acc-t">${accKeys.length ? accKeys.map(k => `<tr><td>${esc(E.EX[k] ? E.EX[k].name : k)}</td><td class="num"><span class="acc-in"><input id="acc-${k}" type="number" inputmode="decimal" data-setting="acc:${k}" value="${state.acc[k].weight}" aria-label="${esc(E.EX[k] ? E.EX[k].name : k)} working weight"><span class="small muted">${E.EX[k] && E.EX[k].load === 'db' ? 'lb each' : 'lb'}</span></span></td></tr>`).join('') : '<tr><td class="muted small">These appear once you enter them in a session.</td></tr>'}</table></div></div>`, { closed: true, sum: `${s.barWeight} lb bar · ${s.plates.length} plate sizes` })
      + foldCard('set-sched', 'Schedule and rests', `<div class="stack"><span class="tiny">Training days</span><span class="small muted">These days are only a note: the four sessions run in order, whenever you train.</span><div class="chips">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<button data-action="set-day" data-d="${x}" aria-pressed="${s.days.includes(x)}">${x}</button>`).join('')}</div></div>
        <div class="grid3"><label class="f"><span>Main <br>rest (sec)</span><input id="set-r1" type="number" inputmode="numeric" data-setting="restPrimary" value="${s.restPrimary}"></label><label class="f"><span>Second <br>rest (sec)</span><input id="set-r2" type="number" inputmode="numeric" data-setting="restSecondary" value="${s.restSecondary}"></label><label class="f"><span>Accessory <br>rest (sec)</span><input id="set-r3" type="number" inputmode="numeric" data-setting="restAccessory" value="${s.restAccessory}"></label></div>
        <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="set-peak" data-setting="includePeak" ${s.includePeak === true ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Include the Peak &amp; Test block</span></label>
        <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="set-warm" data-setting="warmupSets" ${s.warmupSets !== false ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Show warm-up sets</span></label>
        <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" id="set-notify" data-setting="notify" ${s.notify ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Notify me when a rest ends <span class="muted small" style="font-weight:500">(only while ReadySet is open or just after you switch away; iPhone pauses web apps)</span></span></label>`, { closed: true, sum: `${s.days.join(' ')} · rests ${s.restPrimary}/${s.restSecondary}/${s.restAccessory} s` })
      + foldCard('set-extra', 'Cardio log', `<p class="small muted">Cardio is yours to add: nothing in the program asks for it. Log what you do here and Today shows the week's total against about 1,500 kcal, the most that leaves the lifting alone.</p>
        <label class="f">Easy cardio today (min: bike, walk)<div class="row"><input id="extra-cardio" type="number" inputmode="numeric" placeholder="30" style="flex:1"><button class="btn sm" data-action="extra-cardio">Log</button></div></label>
        <label class="f"><span>Usual easy watts <span class="muted small" style="font-weight:500">(for the kcal estimate)</span></span><input id="set-cw" type="number" inputmode="numeric" data-setting="cardioWatts" value="${s.cardioWatts}"></label>
        ${extraThisWeek().length ? `<div class="stack">${extraThisWeek().map(({ c, i }) => `<div class="row between small"><span>${fmtDate(c.date)} · ${c.min} min · ~${c.kcal} kcal</span><button class="btn sm quiet" data-action="extra-del" data-i="${i}" aria-label="Remove ${c.min} minutes on ${fmtDate(c.date)}">Remove</button></div>`).join('')}</div>` : ''}`, { closed: true, sum: extraThisWeek().length ? `${extraThisWeek().reduce((m, x) => m + x.c.min, 0)} min this week` : 'None this week' })
      + foldCard('set-data', 'Data and backups', `${Store.db ? '<p class="small muted">Synced to your Claude account.</p>' : `
        <div class="callout bad">Deleting the home-screen icon deletes this data. Never delete or re-add it without a backup.</div>
        <p class="small">A backup is your whole log in one dated file (${backupSizeText()}). Save it to Files or iCloud Drive; only the newest matters.</p>
        <label class="row" style="gap:10px;font-weight:600"><input type="checkbox" data-setting="backupOffer" ${s.backupOffer ? 'checked' : ''} style="width:22px;height:22px"> <span class="chk-l">Offer a one-tap backup after each session</span></label>`}
        <div class="btnrow">${Store.db ? '' : '<button class="btn" data-action="share-backup">Save backup file</button>'}<button class="btn" data-action="export">Copy backup</button></div>
        ${Store.lastError ? `<div class="callout bad">${esc(Store.lastError)}</div>` : ''}
        <p class="small muted">${lastBak ? `Last backup ${lastBak} (${state.lastBackupKind === 'restore' ? 'restored from a backup' : state.lastBackupKind})` : 'No backup yet'}${since ? ` · ${since} session${since > 1 ? 's' : ''} since` : ''}.</p>
        <button class="btn block" data-action="import-toggle">Restore from a backup file or text</button>
        ${ui.showImport ? `${filePick('Choose a backup file', 'primary block')}<label class="f">Or paste the backup text<textarea id="import-text" rows="4"></textarea></label><button class="btn" data-action="import">Restore from text</button>` : ''}
        ${asideData() ? `<div class="callout">A copy set aside after an error is using ${Math.max(1, Math.round(asideData().length / 1024))} KB.<div class="btnrow" style="margin-top:8px"><button class="btn sm" data-action="aside-copy">Copy it</button>${ui.confirm === 'aside' ? '<button class="btn sm danger" data-action="aside-del">Delete for good</button><button class="btn sm" data-action="confirm-cancel">Keep</button>' : '<button class="btn sm quiet" data-action="aside-del-confirm">Delete</button>'}</div></div>` : ''}
        <button class="btn danger block" data-action="reset-confirm">Start over</button>
        ${ui.confirm === 'reset' ? `<div class="callout bad">This erases the program and every session, for good. Copy a backup first if anything is worth keeping. <div class="btnrow" style="margin-top:8px"><button class="btn sm danger" data-action="reset">Erase everything</button><button class="btn sm" data-action="confirm-cancel">Cancel</button></div></div>` : ''}`, { closed: true, sum: lastBak ? `Last backup ${lastBak}${since ? `, ${since} since` : ''}` : 'No backup yet' })
      + (BUILD ? '<div class="set-foot"><button class="btn" data-action="check-update">Check for updates</button></div>' : '');
  }
  function tmLine() {
    return `Training maxes: squat ${state.lifts.squat.tm}, bench ${state.lifts.bench.tm}, deadlift ${state.lifts.deadlift.tm}. Barbell loads run off these.${LIFTS.some(l => state.lifts[l].est) ? ` Recent estimates: ${LIFTS.filter(l => state.lifts[l].est).map(l => `${LIFTNAME[l].toLowerCase()} ~${Math.round(state.lifts[l].est)}`).join(', ')}.` : ''}`;
  }
  // Numeric settings: an empty field keeps the old value; everything is clamped to a sane range.
  const SETTING_RANGES = { barWeight: [5, 100], cardioWatts: [30, 600], restPrimary: [30, 600], restSecondary: [30, 600], restAccessory: [15, 600] };
  // From now on the maxes as they stand are the base a block replay starts from (see recalibrateBlock).
  function markCalibBase() {
    state.program.calibBaseTs = state.current && state.current.phase !== 'edit' ? Math.min(Date.now(), (state.current.ts || Date.now()) - 1) : Date.now();
    state.program.deloadOffer = null; // a max set by hand: "your maxes held" is no longer the app's to say
    state.program.fatigueBase = {}; state.program.calibDrops = {}; // a replay from here starts with no drops, so live does too
    for (const l of LIFTS) state.lifts[l].floorRM = state.lifts[l].oneRM;
    E.markReplayBase(state);
  }
  // An accessory's weight set in Settings while a session is open: its sets not lifted yet take it, as a changed max moves a
  // lift's. true when sets of it are already done today.
  function rebaseAccessory(k) {
    const s = state.current; if (!s || s.phase === 'edit') return false;
    const e = s.exercises.find(x => x.ex === k && !x.lift); if (!e) return false;
    const f = planNow(s).find(x => x.slotKey === e.slotKey && x.ex === k), y = f && f.sets[0]; if (!y) return false;
    const open = e.sets.filter(x => !x.done && !x.manualW); for (const x of open) { x.w = y.w; x.reps = y.reps; x.actualW = null; }
    if (open.length === e.sets.length) { e.repRange = f.repRange; e.needsWeight = !!f.needsWeight; e.note = f.note || null; }
    return e.sets.some(x => x.done);
  }
  function applySetting(key, val) {
    const s = state.settings;
    const n = val === '' || val == null ? NaN : Number(val);
    if (key.startsWith('1rm:')) {
      const l = key.split(':')[1]; if (!LIFTS.includes(l)) return;
      const old = state.lifts[l].oneRM, bar = s.barWeight;
      if (!(n >= bar && n <= 2000)) { ui.pendingMax = null; toast(`A 1RM between ${bar} and 2000 lb`); return 'reset'; }
      const v = Math.round(n * 2) / 2;
      if (v === old) { ui.pendingMax = null; return; }
      if (old > 0 && Math.abs(v / old - 1) > 0.15 && !(ui.pendingMax && ui.pendingMax.ok)) { if (ui.pendingMax && ui.pendingMax.l !== l) toast(`${LIFTNAME[ui.pendingMax.l]} 1RM not changed (it needed a confirm)`); ui.pendingMax = { l, v }; return 'confirm'; } // a dropped or doubled digit is asked about first
      if (ui.pendingMax && ui.pendingMax.l !== l) toast(`${LIFTNAME[ui.pendingMax.l]} 1RM not changed (it needed a confirm)`); // another lift's question goes with this change: said, not dropped in silence
      ui.pendingMax = null; state.undo = null; // the Undo snapshot holds the maxes: it cannot outlive a hand-set one
      E.applyTM(state, l, v); state.lifts[l].est = null; state.lifts[l].beganRM = v; state.lifts[l].starts = []; markCalibBase(); addLog(`${LIFTNAME[l]} 1RM set to ${v} by hand.`); rebaseSession();
    }
    else if (key === 'tmPct') { if ([0.85, 0.875, 0.9, 0.925].includes(n)) { state.undo = null; s.tmPct = n; s.tmPctChosen = n; LIFTS.forEach(l => E.applyTM(state, l, state.lifts[l].oneRM)); addLog(`Training Max set to ${Math.round(n * 1000) / 10}% by hand.`); rebaseSession(`Remaining sets rebased to the Training Max at ${Math.round(n * 1000) / 10}%`); } }
    else if (key === 'autoCalibrate') { s.autoCalibrate = !!val; if (val) { state.undo = null; markCalibBase(); } }
    else if (key.startsWith('acc:')) { const k = key.split(':')[1]; if (!Object.prototype.hasOwnProperty.call(E.EX, k)) return;
      if (!(n >= 0 && n <= 2000)) { if (Number.isFinite(n)) toast('A weight from 0 to 2000 lb'); return 'reset'; } // said, and the field shows what was kept (A19 C1P7-03)
      if (n === 0) { state.undo = null; delete state.acc[k]; const done = rebaseAccessory(k); toast(`${E.EX[k].name} cleared: ${done ? 'the sets you did today set it again when you save' : 'its next session asks for a starting weight'}`); save(); return 'reset'; } // 0 is no weight: kept, every set asked whether 0 was a typo
      state.undo = null; state.acc[k] = { weight: n, updated: null }; rebaseAccessory(k); } // the Undo snapshot holds the accessory weights too
    else if (key === 'includePeak') s.includePeak = !!val;
    else if (key === 'warmupSets') s.warmupSets = !!val;
    else if (key === 'notify') { if (val) enableNotify(); else { s.notify = false; postSw({ type: 'rest-cancel' }); } }
    else if (key === 'backupOffer') { s.backupOffer = !!val; if (!val) state.backupOffer = false; }
    else if (key === 'squatStyle') { if (['lowbar', 'highbar'].includes(val)) { s.squatStyle = val; if (state.current) toast('Applies from the next session'); } }
    else if (key === 'deadliftStyle') { if (['conventional', 'sumo'].includes(val)) { s.deadliftStyle = val; if (state.current) toast('Applies from the next session'); } }
    else if (key === 'dbIncrement') { if ([2.5, 5].includes(n)) s.dbIncrement = n; }
    else if (SETTING_RANGES[key]) {
      const [lo, hi] = SETTING_RANGES[key];
      if (!Number.isFinite(n)) return 'reset';
      const v = key === 'barWeight' ? Math.round(Math.min(hi, Math.max(lo, n)) * 2) / 2 : Math.min(hi, Math.max(lo, Math.round(n)));
      if (v !== n) toast(`Kept to ${v} (allowed ${lo}–${hi})`);
      s[key] = v;
      const cur = state.current;
      if (cur && /^rest/.test(key)) { // the open session uses the new rests from its next set
        const heavy = E.BLOCKS[cur.blockIdx] && E.BLOCKS[cur.blockIdx].id !== 'build' && !cur.isRest && !cur.isDeload && (cur.isTest || cur.mode !== 'light'); // as the engine sets it: +60 s for heavy sets only
        cur.exercises.forEach(e => { e.rest = e.role === 'primary' ? s.restPrimary + (heavy ? 60 : 0) : e.role === 'secondary' ? s.restSecondary : s.restAccessory; });
      }
      if (key === 'barWeight') { LIFTS.forEach(l => E.applyTM(state, l, state.lifts[l].oneRM)); rebaseSession('Remaining sets re-rounded to your bar and plates'); }
      save(); return v !== n ? 'reset' : undefined;
    }
    save();
  }

  // ---------- Events ----------
  let lastTap = { t: -1e9, x: 0, y: 0, a: '' };
  const REPEATABLE = new Set(['timer-add', 'chart-step', 'chart-pick', 'vol-step', 'vol-pick']); // tapping these twice on purpose is normal
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-action],[data-view]');
    if (!t || !booted) return;
    if (ev.isTrusted && state && state.current) unlockAudio();
    if (t.dataset.view) {
      leaveSetting(t); // a number typed in Settings is kept when the next tap is a tab
      if (heldSlip('', {})) return; // a value the typo check would question asks first (A15-R3-01)
      // Leaving a session for another tab and coming back returns you to the same spot.
      if (view === 'today' && state.current) ui.todayScroll = scroller().scrollTop;
      if (view === 'history' && t.dataset.view !== 'history') { ui.histAll = false; ui.volSel = null; }
      if (ui.pendingMax) toast(`${LIFTNAME[ui.pendingMax.l]} 1RM not changed (it needed a confirm)`);
      view = t.dataset.view; ui.confirm = null; ui.pendingRestore = null; ui.backfill = null; ui.confirmDel = null; ui.showImport = false; ui.setupRestore = false; ui.pendingMax = null; render();
      scrollToY(view === 'today' && state.current ? (ui.todayScroll || 0) : 0); return;
    }
    const a = t.dataset.action, d = t.dataset;
    if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
    if (ev.isTrusted && performance.now() < (ui.quietUntil || 0)) return; // the screen just changed under the finger
    if (ev.isTrusted && t.tagName !== 'INPUT') {
      // A click made from the keyboard has no place (0, 0 every time), so two different buttons worked one after the other
      // were "the same spot" and the second was dropped (A19 C1P11-05). There the same control is what counts: a held
      // Enter still acts once.
      const now = ev.timeStamp || performance.now(), byKey = ev.detail === 0 && !ev.clientX && !ev.clientY, id = [a, d.k, d.v, d.ei, d.si, d.id].join('|');
      const near = byKey ? id === lastTap.id : Math.abs(ev.clientX - lastTap.x) < 32 && Math.abs(ev.clientY - lastTap.y) < 32;
      if (now - lastTap.t < 380 && near && !(a === lastTap.a && REPEATABLE.has(a))) return;
      lastTap = { t: now, x: ev.clientX, y: ev.clientY, a, id };
    }
    const held = anchorFor(t, a); // measured before the field is left: committing a typed value can add a note above the control (C1P6-07)
    leaveSetting(t);
    if (heldSlip(a, d)) return; // the check opens and takes this tap; you answer, then tap again (A15-R3-01)
    if (leaveField(a, d)) return; // a sane typed value is committed (and carries) before the tap acts, as on a desktop (decision 15)
    anchor = held; if (anchor) holdAnchor(); Promise.resolve().then(() => { anchor = null; }); // back where it was before the tap acts, and held there through its redraw
    if (a === 'done' || a === 'rpe') { ui.lastEi = Number(d.ei); if (state.current) state.current.lastEi = ui.lastEi; }
    switch (a) {
      case 'ex-fold': { const e = state.current && state.current.exercises[Number(d.ei)]; if (e) { e.fold = d.v === 'closed' ? 'closed' : 'open'; if (e.fold === 'closed' && ui.editSets) delete ui.editSets[Number(d.ei)]; save(); render(); } break; }
      case 'fold-all': { const s = state.current; if (s) { s.exercises.forEach(e => { e.fold = d.v === 'closed' ? 'closed' : 'open'; }); if (d.v === 'closed') ui.editSets = {}; save(); render(); } break; }
      case 'edit-sets': { ui.editSets = ui.editSets || {}; const i = Number(d.ei); if (ui.editSets[i]) delete ui.editSets[i]; else { applyPendingType(); ui.editSets[i] = true; } render(); break; }
      case 'del-set': deleteSet(Number(d.ei), Number(d.si)); break;
      case 'undo-del': undoDeleteSet(Number(d.ei)); break;
      case 'warm-open': ui.openWarm = ui.openWarm || {}; ui.openWarm[Number(d.ei)] = true; render(); break;
      case 'warm-close': if (ui.openWarm) delete ui.openWarm[Number(d.ei)]; render(); break;
      case 'setup-next': if (ui.setupStep === 1) { // the same range the last step checks, said here where the number was typed
        const dr = draft(), barW = Math.round(Math.min(100, Math.max(5, Number(dr.barWeight) || 45)) * 2) / 2;
        const bad = LIFTS.filter(l => !(Number(dr[l]) > 0)); if (bad.length) { toast(`Enter a ${LIFTNAME[bad[0]]} max`); return; }
        const off = LIFTS.filter(l => !(Number(dr[l]) >= barW && Number(dr[l]) <= 2000)); if (off.length) { toast(`Enter a ${LIFTNAME[off[0]]} max between ${barW} and 2000 lb`); return; }
      }
      if (ui.setupStep === 2 && setupOff('barWeight', 5, 100, 'a bar weight')) return; // said here, as Settings says it, not changed in silence (C1P7-01)
      ui.setupStep++; render(); scrollToY(0); break;
      case 'setup-back': ui.setupStep = Math.max(0, ui.setupStep - 1); render(); break;
      case 'setup-calc': { const dr = draft(); dr.calc[d.lift] = dr.calc[d.lift] ? null : {}; render(); break; }
      case 'setup-apply-calc': { const dr = draft(), c = dr.calc[d.lift] || {}; const w = Number(c.w), r = Number(c.r), e = c.e == null || c.e === '' ? 8 : Number(c.e);
        if (w > 0 && r > 12) { toast('Use a set of 12 reps or fewer'); break; } // a high-rep set says little about a max (C1P7-D01)
        if (w > 0 && r > 0 && !(e >= 5 && e <= 10)) { toast('RPE between 5 and 10'); break; } // the field's own range, which typing ignores
        if (w > 0 && r > 0) { dr[d.lift] = Math.round(E.e1rm(w, r, e) / 2.5) * 2.5; dr.calc[d.lift] = null; render(); } else toast('Enter weight and reps'); break; }
      case 'setup-plate': { const dr = draft(), p = Number(d.p); if (dr.plates.includes(p) && dr.plates.length === 1) { toast('Keep at least one plate size'); break; } dr.plates = dr.plates.includes(p) ? dr.plates.filter(x => x !== p) : dr.plates.concat(p); render(); break; }
      case 'setup-day': { const dr = draft(); dr.days = dr.days.includes(d.d) ? dr.days.filter(x => x !== d.d) : dr.days.concat(d.d); render(); break; }
      case 'setup-finish': finishSetup(); break;
      case 'checkin': if (layoffPending()) { toast('Choose how to come back first'); scrollToY(0); break; } startCheckin(); break; // after a week or more off the old loads run only when you say so: started past the card, the session ran in full and the offer was gone
      case 'ci': { const c = ui.checkin; if (d.k.startsWith('g:')) c.groups[d.k.slice(2)] = Number(d.v); else c[d.k] = Number(d.v); render(); break; }
      case 'ci-submit': submitCheckin(); break;
      case 'ci-cancel': ui.checkin = null; render(); scrollToY(0); break;
      case 'ci-back': ui.checkin.result = null; render(); break;
      case 'ci-choice': ui.checkin.choice = d.v; render(); break;
      case 'ci-rest': restToday(); break;
      case 'start-session': startSession(d.mode); break;
      case 'skip-session': clearTimeout(ui.skipArm); if (ui.skipArm) { ui.skipArm = 0; skipSession(); } else { toast('Tap again to skip this session'); ui.skipArm = setTimeout(() => { ui.skipArm = 0; }, 3000); } break; // the second tap within 3 s skips; each arming gets its own full 3 s (A15-C1-03)
      case 'done': toggleDone(Number(d.ei), Number(d.si)); break;
      case 'rpe': openRpe(Number(d.ei), Number(d.si)); break;
      case 'rpe-pick': {
        const sh = ui.sheet, e = sh && state.current && state.current.exercises[sh.ei], x = e && e.sets[sh.si];
        ui.sheet = null; renderSheet();
        if (!x) { render(); break; }
        if (d.v === 'skip') break; // the set is already logged; it just has no rating
        const v = d.v === '' ? null : Number(d.v);
        if (!x.done && v != null && !markDone(sh.ei, sh.si)) { if (ui.sheet && ui.sheet.kind === 'check') ui.sheet.rpe = v; break; } // rating an unticked set logs it; a weight check may come first and keeps the rating
        x.rpe = v; ui.lastEi = sh.ei; state.current.lastEi = sh.ei;
        recalcExercise(sh.ei); afterSetChange(); save(); render(); break;
      }
      case 'check-use': case 'check-keep': case 'check-fix': {
        const sh = ui.sheet; ui.sheet = null; renderSheet();
        const e = sh && state.current && state.current.exercises[sh.ei], x = e && e.sets[sh.si]; if (!x || !sh.odd) break;
        const o = sh.odd;
        if (a === 'check-fix') { render(); fixField($(`#${o.field === 'w' ? 'w' : 'r'}-${sh.ei}-${sh.si}`), o.typed != null ? o.typed : o.v); break; }
        const val = a === 'check-use' ? o.use : o.v;
        if (a === 'check-use' && o.carried) { // the weight this set carried before the slip: put it back as it was (still carried from that set)
          x.actualW = val; delete x.autoW; const inp = $(`#w-${sh.ei}-${sh.si}`); if (inp) inp.value = val;
          if (sh.rpe != null) x.rpe = sh.rpe;
          save(); if (sh.then === 'tick' && !x.done) toggleDone(sh.ei, sh.si); else render();
          break;
        }
        if (o.field === 'w') { if (a === 'check-keep') x.okW = val; } else if (a === 'check-keep') x.okR = val;
        // "Use" the plan's own weight on a set not yet lifted: it goes back to following the plan (and
        // the auto-correction), as if nothing had been typed.
        const back = a === 'check-use' && o.field === 'w' && !x.done && val === x.w;
        const inp = $(`#${o.field === 'w' ? 'w' : 'r'}-${sh.ei}-${sh.si}`); if (inp) inp.value = back ? '' : val;
        if (o.field === 'w' && !x.done && !back) x.manualW = true; // your number: the auto-correction leaves it alone
        if (back) { x.manualW = false; setField(sh.ei, sh.si, 'w', null, false); } else setField(sh.ei, sh.si, o.field, val, false);
        if (sh.rpe != null) x.rpe = sh.rpe; // a rating picked before the check
        if (sh.then === 'tick' && !x.done) toggleDone(sh.ei, sh.si); else render();
        break;
      }
      case 'cut-sets': cutSets(Number(d.ei)); break;
      case 'restore-sets': restoreSets(Number(d.ei)); break;
      case 'sheet-close': if (ev.target === t || ev.target.closest('[data-stop]') == null || t.tagName === 'BUTTON') { const was = ui.sheet; ui.sheet = null; renderSheet(); if (was && was.kind === 'check') render(); } break;
      case 'toggle-skip': { const s = state.current, e = s.exercises[Number(d.ei)]; const i = s.skippedSlots.indexOf(e.slotKey); if (i >= 0) s.skippedSlots.splice(i, 1); else s.skippedSlots.push(e.slotKey); afterSetChange(); save(); render(); break; }
      case 'finish-lifting': finishLifting(false); break;
      case 'post-back': { const s = state.current; if (s && s.phase === 'post') { s.phase = 'lift'; delete s.finishedAt; if (ui.postPlan !== planKey()) rebaseSession(); /* a max or the plates changed while the rating screen was open (or a reload forgot what they were: a rebase with nothing changed changes nothing) */ save(); render(); scrollToY(ui.todayScroll || 0); keepAwake(); } break; }
      case 'edit-cancel-confirm': cancelEdit(true); break;
      case 'finish-confirm': finishLifting(true); break;
      case 'abandon': ui.confirm = 'abandon'; render(); break;
      case 'abandon-confirm': abandon(); break;
      case 'confirm-cancel': ui.confirm = null; render(); break;
      case 'post-diff': state.current.post = state.current.post || { difficulty: 0 }; state.current.post.difficulty = Number(d.v); save(); if (state.current.phase === 'edit') { document.querySelectorAll('[data-action="post-diff"]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === state.current.post.difficulty))); } else render(); break;
      case 'edit-session': startEdit(d.id); break;
      case 'card-fold': { const sec = t.closest('[data-fold]'); if (sec) { setCardFold(sec, !sec.classList.contains('closed')); saveFolds(); syncFoldAll(); } break; }
      case 'fold-tab': { const all = [...document.querySelectorAll('#main [data-fold]')], close = all.some(s => !s.classList.contains('closed')); all.forEach(s => setCardFold(s, close)); saveFolds(); syncFoldAll(); break; }
      case 'log-all': ui.logAll = true; render(); break;
      case 'chart-pick': case 'chart-step': case 'chart-close': {
        const lift = d.lift; if (!LIFTS.includes(lift)) break;
        // "Earlier" / "Later" hold themselves still, so they can be tapped again without moving the thumb (the details
        // above them change length per session, A15-R2-02); a pick and Close hold the chart.
        const cv = document.getElementById('c-' + lift), stepSel = a === 'chart-step' ? `[data-action="chart-step"][data-lift="${d.lift}"][data-dir="${d.dir}"]` : null;
        if (cv) { const ct = cv.getBoundingClientRect().top; anchor = { sel: stepSel || '#c-' + lift, fallback: '#c-' + lift, top: stepSel ? t.getBoundingClientRect().top : ct, fallbackTop: ct }; }
        if (a === 'chart-close') { ui.chartSel = null; redrawTrend(); break; }
        if (a === 'chart-step') { const pts = sessionEsts(lift), i = ui.chartSel ? pts.findIndex(p => p.id === ui.chartSel.id) : -1, ni = Math.max(0, Math.min(pts.length - 1, i + Number(d.dir))); if (pts[ni]) ui.chartSel = { lift, id: pts[ni].id }; redrawTrend(true); break; }
        const hits = chartHits[lift] || []; if (!hits.length) break;
        const rc = t.getBoundingClientRect(), px = ev.clientX - rc.left, py = ev.clientY - rc.top;
        let best = null, bd = Infinity; for (const h of hits) { const dd = Math.abs(h.px - px) + Math.abs(h.py - py) * 0.35; if (dd < bd) { bd = dd; best = h; } }
        if (best) { ui.chartSel = { lift, id: best.id }; redrawTrend(); }
        break;
      }
      case 'vol-pick': case 'vol-step': case 'vol-close': {
        // As on the 1RM charts: "Earlier" / "Later" hold themselves still, a pick or Close holds the chart tapped.
        const runs = volumeWeeks(), cv = a === 'vol-pick' ? t : document.getElementById('c-vol-load'), stepSel = a === 'vol-step' ? `[data-action="vol-step"][data-dir="${d.dir}"]` : null;
        if (cv) { const ct = cv.getBoundingClientRect().top, id = '#' + cv.id; anchor = { sel: stepSel || id, fallback: id, top: stepSel ? t.getBoundingClientRect().top : ct, fallbackTop: ct }; }
        if (a === 'vol-close') { ui.volSel = null; redrawVolume(); break; }
        if (a === 'vol-step') { const cur = ui.volSel != null ? runs.findIndex(r => r.x0 === ui.volSel) : -1, i = cur < 0 ? runs.length - 1 : cur, ni = Math.max(0, Math.min(runs.length - 1, i + Number(d.dir))); if (runs[ni]) ui.volSel = runs[ni].x0; redrawVolume(); break; }
        const hits = chartHits.vol || []; if (!hits.length) break;
        const px = ev.clientX - t.getBoundingClientRect().left;
        let best = null, bd = Infinity; for (const h of hits) { const dd = Math.abs(h.px - px); if (dd < bd) { bd = dd; best = h; } }
        if (best) { ui.volSel = best.x0; redrawVolume(); }
        break;
      }
      case 'chart-open': showSessionInHistory(d.id); break;
      case 'hist-all': ui.histAll = true; render(); break;
      case 'report-all': ui.reportAll = state.lastReport ? state.lastReport.title + '|' + state.lastReport.lines.length : null; render(); break;
      case 'edit-save': saveEdit(); break;
      case 'edit-cancel': cancelEdit(false); break;
      case 'backfill-open': { const y = new Date(); y.setDate(y.getDate() - 1); let dt = todayISO(y); const mn = backfillMin(); if (dt < mn) dt = mn; const P = state.program; ui.backfill = { date: dt, mode: P.lightRestOfWeek ? 'light' : pushingOn() ? 'trim' : 'full' }; /* the session Today previews (renderToday's planMode) */ ui.checkin = null; render(); break; }
      case 'backfill-cancel': ui.backfill = null; render(); break;
      case 'backfill-start': startBackfill(); break;
      case 'layoff-ease': { const newest = newestSessionDate(); if (!newest) break; snapshot('Eased back in after a layoff'); ui.checkin = null; const gapNow = daysBetween(newest, todayISO()), had = layoffHandled(newest).cut, lines = E.layoffAdjust(state, gapNow, had); state.program.layoffHandled = `${newest}:${layoffTier(gapNow)}:${Math.max(had, E.layoffCut(gapNow))}`; lines.forEach(addLog); if (lines.length) state.lastReport = { title: 'Back after a layoff', lines }; save(); render(); break; }
      case 'layoff-skip': { const newest = newestSessionDate(); if (newest) state.program.layoffHandled = `${newest}:${layoffTier(daysBetween(newest, todayISO()))}:${layoffHandled(newest).cut}`; } state.program.deloadOffer = null; addLog('Carried on as planned after a layoff.'); save(); render(); break;
      case 'post-next': if (!state.current.post || !state.current.post.difficulty) { toast('Pick how it went first'); return; } completeSession(); break; // the session is saved here: cardio is no step of it (2026-12-15)
      case 'timer-add': if (ui.timer) { ui.timer.end = Math.max(ui.timer.end, Date.now()) + 30000; ui.timer.fired = false; if (state.timer) { state.timer.end = ui.timer.end; state.timer.firedAt = 0; } armSw(); tickTimer(); scheduleTick(); Store.saveLocal(state); } break;
      case 'timer-stop': stopTimer(); Store.saveLocal(state); break;
      case 'dismiss-report': state.lastReport = null; ui.reportAll = false; delete folds._report; delete folds['today-report']; saveFolds(); save(); render(); break;
      case 'undo': undoLast(); break;
      case 'undo-dismiss': state.undo = null; save(); render(); break;
      case 'offer-dismiss': state.backupOffer = false; save(); render(); break;
      case 'apply-update': applyUpdateIfSafe(true); break;
      case 'check-update': { lastUpdateCheck = 0; checkForUpdate(true).then(r => { if (r === 'latest') toast(`You have the latest version (build ${BUILD.slice(0, 7)}${BUILT ? ` from ${fmtDate(BUILT)}, ${BUILT.slice(0, 4)}` : ''})`); else if (r === 'guarded') toast('An update is waiting: close the app fully and reopen it'); else if (r === 'failed') toast('Could not reach the server. Try again with a connection'); }); break; }
      case 'deload-now-confirm': if (state.current) { toast('Finish or discard the open session first'); break; } ui.confirm = 'deload'; render(); break;
      case 'rest-now-confirm': if (state.current) { toast('Finish or discard the open session first'); break; } ui.confirm = 'rest'; render(); break;
      case 'deload-now': { if (state.current) { toast('Finish or discard the open session first'); break; } const easy = !E.BLOCKS[state.program.blockIdx].deload; /* Peak: an easy week stands in, and is named as one (A19 C1P7-02) */ snapshot(easy ? 'Easy week inserted' : 'Deload started early'); const ok = E.startDeloadNow(state); ui.confirm = null; ui.checkin = null; if (ok) addLog(easy ? 'Easy week inserted: Peak has no deload week.' : 'Deload started early.'); else { state.undo = null; toast('Already in a light week'); } save(); render(); break; }
      case 'offer-skip': skipDeloadNow(); break;
      case 'offer-keep': state.program.deloadOffer = null; save(); render(); break;
      case 'deload-later': snapshot('Deload suggestion dismissed'); state.program.pendingDeload = false; state.program.pushOn = true; addLog('Deload suggestion declined; this week runs trimmed (no bonus reps or earned sets, loads 2.5% down).'); save(); render(); break;
      case 'rest-now': { if (state.current) { toast('Finish or discard the open session first'); break; } snapshot('Easy week inserted'); const ok = E.startActiveRest(state, 1); ui.confirm = null; ui.checkin = null; if (ok) addLog('Easy week inserted.'); else { state.undo = null; toast('Already in a light week'); } save(); render(); break; }
      case 'set-plate': { const s = state.settings, p = Number(d.p); if (s.plates.includes(p) && s.plates.length === 1) { toast('Keep at least one plate size'); break; } s.plates = (s.plates.includes(p) ? s.plates.filter(x => x !== p) : s.plates.concat(p)).sort((a, b) => b - a); s.increment = Math.min(10, E.loadStep(s.plates)); LIFTS.forEach(l => E.applyTM(state, l, state.lifts[l].oneRM)); rebaseSession('Remaining sets re-rounded to your bar and plates'); save(); render(); break; }
      case 'set-day': { const s = state.settings; if (s.days.length === 1 && s.days[0] === d.d) { toast('Keep at least one training day'); break; } s.days = s.days.includes(d.d) ? s.days.filter(x => x !== d.d) : s.days.concat(d.d); save(); render(); break; } // an empty list reloads as the defaults (sanitize.js)
      case 'extra-del': { const i = Number(d.i), c = (state.extraCardio || [])[i]; if (c) { state.extraCardio.splice(i, 1); save(); toast(`Removed ${c.min} min`); render(); } break; }
      case 'extra-cardio': { const m = Math.min(600, Math.max(0, Math.round(Number($('#extra-cardio').value) || 0))); if (m > 0) { state.extraCardio = state.extraCardio || []; state.extraCardio.push({ date: todayISO(), min: m, kcal: E.cardioKcal(m, state.settings.cardioWatts) }); save(); toast(`Logged ${m} min`); render(); } break; }
      case 'export': copyBackup(); break;
      case 'share-backup': shareBackup(); break;
      case 'import-toggle': ui.showImport = !ui.showImport; render(); break;
      case 'import': restoreFromText(($('#import-text') || {}).value || ''); break;
      case 'restore-confirm': if (ui.pendingRestore) applyRestore(ui.pendingRestore); break;
      case 'restore-cancel': ui.pendingRestore = null; render(); break;
      case 'setup-restore': ui.setupRestore = !ui.setupRestore; render(); break;
      case 'recover-aside': { const a = asideData(); if (!restoreFromText(a, true) && !state.setupDone) recoveryCard(new Error('This copy cannot be read by this version. Copy it somewhere safe; a later update may read it.'), a); break; }
      case 'aside-copy': { const a = asideData(); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(a).then(() => toast('Copied'), () => toast('Could not copy')); else toast('Could not copy'); break; }
      case 'aside-del-confirm': ui.confirm = 'aside'; render(); break;
      case 'aside-del': try { localStorage.removeItem(Store.key + '.unreadable'); } catch (e) { /* ignore */ } ui.confirm = null; if (Store.lastError) Store.saveLocal(state); render(); toast('Removed'); break; // the room it took may be what a refused save was waiting for
      case 'reset-confirm': ui.confirm = 'reset'; render(); break;
      case 'reset': { stopTimer(); releaseAwake(); const gone = state.sessions.map(s => s.id); state = E.defaultState(); for (const id of gone) Store.deleteSession(id); ui.confirm = null; ui.setupStep = 0; ui.draft = null; ui.checkin = null; ui.sheet = null; ui.pendingRestore = null; ui.backfill = null; ui.showImport = false; ui.editSets = {}; ui.lastDeleted = null; ui.lastEi = null; renderSheet(); save(); render(); break; }
      case 'delete-cancel': ui.confirmDel = null; render(); break;
      case 'max-apply': if (ui.pendingMax) { const pm = ui.pendingMax; ui.pendingMax = { l: pm.l, v: pm.v, ok: true }; applySetting('1rm:' + pm.l, pm.v); ui.pendingMax = null; render(); } break;
      case 'max-cancel': ui.pendingMax = null; render(); break;
      case 'delete-session': { if (state.current) { toast('Finish or discard the open session first'); break; } if (!d.sure) { ui.confirmDel = d.id; render(); break; } ui.confirmDel = ui.checkin = null; const i = state.sessions.findIndex(s => s.id === d.id); if (i >= 0) { const s = state.sessions[i]; const inWeek = sessionsOfWeek().some(x => x.id === s.id); snapshot(`Deleted ${s.dayName} (${fmtDate(s.date)})`, { restoreSession: s }); state.sessions.splice(i, 1); Store.deleteSession(d.id);
        if (!s.skipped && inBlock(s) && (s.ts || 0) > (state.program.calibBaseTs || 0)) { const lines = [`${s.dayName} (${fmtDate(s.date)}) deleted.`].concat(recalibrateBlock(inWeek ? 'This week\'s review will leave it out.' : null)); lines.forEach(addLog); state.lastReport = { title: 'Session deleted', lines, sessionId: null }; }
        const acc = s.skipped ? [] : reAccessories(s); if (acc.length) { acc.forEach(addLog); if (state.lastReport && state.lastReport.title === 'Session deleted') state.lastReport.lines = state.lastReport.lines.concat(acc); else state.lastReport = { title: 'Session deleted', lines: acc, sessionId: null }; }
        save(); render(); toast(state.undo ? 'Deleted. Undo is at the top of History.' : 'Deleted. Storage is full, so this cannot be undone.'); } break; } // a save that only fits without the Undo copy drops it (Store.saveLocal)
    }
  });
  // Restore a backup (pasted text or a chosen file). Untrusted: it goes through the sanitizer and can
  // never carry an undo snapshot or anything outside the whitelist.
  function restoreFromText(txt, fromAside) {
    let fresh;
    try {
      if (txt.length > 20e6) throw new Error('too large');
      const obj = JSON.parse(String(txt).replace(/^\uFEFF/, ''));
      if (!obj || typeof obj !== 'object' || !obj.settings || !obj.program) throw new Error('bad');
      fresh = cleanState(obj, false);
      if (!fresh.setupDone) throw new Error('no maxes');
    } catch (e) { toast('That does not look like a ReadySet backup'); return false; }
    if (state.current) { toast('Finish or discard the open session first'); return false; }
    if (!state.setupDone && !fromAside && storedProgramMissed()) { location.reload(); return false; }
    if (state.setupDone && state.sessions.some(x => !x.skipped)) { ui.pendingRestore = fresh; render(); scrollToY(0); return false; }
    return applyRestore(fresh, fromAside);
  }
  function sessionSpan(list) {
    const done = list.filter(x => !x.skipped); if (!done.length) return 'no sessions';
    let newest = done[0].date; for (const x of done) if (x.date > newest) newest = x.date;
    return `${done.length} session${done.length === 1 ? '' : 's'}, newest ${fmtDate(newest)}`;
  }
  function renderRestoreConfirm() {
    const f = ui.pendingRestore; if (!f) return '';
    const newest = (l) => l.filter(x => !x.skipped).reduce((m, x) => (x.date > m ? x.date : m), '');
    const older = newest(f.sessions) < newest(state.sessions);
    // A backup taken earlier the same day is not older by date, but a session logged after it is still lost: counted by id.
    const inIt = new Set(f.sessions.map(x => x.id)), lost = older ? 0 : state.sessions.filter(x => !x.skipped && !inIt.has(x.id)).length;
    return `<div class="card"><h3>Replace this phone's data?</h3>
      <div class="callout">Backup: ${esc(sessionSpan(f.sessions))}</div>
      <div class="callout">On this phone now: ${esc(sessionSpan(state.sessions))}</div>
      ${older ? `<div class="callout bad">${newest(f.sessions) ? `This backup is older than what is on this phone. Sessions after ${fmtDate(newest(f.sessions))} would be lost.` : 'This backup has no sessions: every session on this phone would be lost.'}</div>` : lost ? `<div class="callout bad">${lost} session${lost === 1 ? ' on this phone is' : 's on this phone are'} not in this backup and would be lost.</div>` : ''}
      <div class="btnrow"><button class="btn danger" data-action="restore-confirm">Replace</button><button class="btn" data-action="restore-cancel">Cancel</button></div></div>`;
  }
  function applyRestore(fresh, fromAside) { // fromAside: this phone's own copy, not a backup: its session stays and it has not been backed up
    ui.pendingRestore = null;
    if (!fromAside) { fresh.lastBackupAt = Date.now(); fresh.lastBackupKind = 'restore'; }
    // a new install has not been asked yet: a ticked box would promise alerts that never come
    let may = false; try { may = 'Notification' in window && Notification.permission === 'granted'; } catch (e) { /* no notifications here */ } if (!may) fresh.settings.notify = false;
    try {
      const oldIds = state.sessions.map(x => x.id), prev = state;
      if (!fromAside) fresh.current = null;
      fresh.timer = null;
      stopTimer();
      if (Store.db && prev.deletedIds) fresh.deletedIds = window.AppCore.noteLive(prev.deletedIds, fresh.sessions.map(x => x.id)); // the account copy's deletes stand, except a session the backup brings back
      try { state = fresh; migrate(); } catch (e) { state = prev; throw e; }
      if (fromAside) { try { localStorage.removeItem(Store.key + '.unreadable'); } catch (e) { /* ignore */ } }
      postSw({ type: 'rest-cancel' }); Store.pushAll(state);
      for (const id of oldIds) if (!state.sessions.some(x => x.id === id)) Store.deleteSession(id);
      save(); ui.showImport = false; ui.setupRestore = false; ui.checkin = null; ui.confirm = null; view = 'today';
      { const n = state.sessions.filter(x => !x.skipped).length; toast(`Restored: ${n} session${n === 1 ? "" : "s"}`); }
    } catch (e) { toast('That does not look like a ReadySet backup'); return false; }
    // Drawn outside the try: the backup is already in and saved, so a drawing error must not call it a bad backup.
    try { render(); } catch (e) { toast('Restored. Close and reopen ReadySet to see it.'); }
    return true;
  }
  function restoreFromFile(input) {
    const f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    if (f.size > 20e6) { toast('That file is too large to be a ReadySet backup'); return; }
    const r = new FileReader();
    r.onload = () => restoreFromText(String(r.result || ''));
    r.onerror = () => toast('Could not read that file');
    r.readAsText(f);
  }
  // A real file input inside a button-styled label: tapping it opens the Files picker on iPhone.
  function filePick(label, extraClass) {
    return `<label class="btn file-pick ${extraClass || ''}">${label}<input type="file" accept=".json,application/json,text/json,text/plain" data-action="import-file" aria-label="${label}"></label>`;
  }
  function fallbackCopy(txt) { const ta = document.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:1px;opacity:0'; document.body.appendChild(ta); ta.select(); try { ta.setSelectionRange(0, txt.length); } catch (e) { /* iOS needs the explicit range for a read-only field */ } let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); if (ok) { noteBackup('clipboard'); toast('Backup copied. Paste it into Notes.'); render(); } else toast(Store.db ? 'Copy failed. Try again.' : 'Copy failed. Use Save backup file instead.'); } // the claude.ai copy has no Save backup file button
  // "Fix it" on the typo check (A14-C1-12): the field keeps what you typed, so one wrong digit is one
  // key, and nothing is stored yet. The value is checked again when you tick the set (markDone reads
  // the field) or leave the field: a field left unchanged sends no change event, so focusout does it.
  // A15-R3-01: a value the typo check would question waits, unsaved, in its field (A15-R2-01). On the iPhone a tap on a
  // button does not leave the field, and the redraw that tap starts would drop the value without a word. So before any
  // other tap acts, the check is opened for it and takes that tap; you answer, then tap again. That row's tick when it
  // logs the set reads the field itself; an open sheet's buttons are the answer. The tab bar and the rest bar ask from
  // their touch, before the app leaves the field (A15-R4-01); a click on +30s or Done redraws nothing under the field.
  // A sane value never gets here. Where the browser leaves the field first (a desktop click), no set field is focused
  // by now and this does nothing.
  function heldSlip(a, d) {
    const s = state && state.current, f = document.activeElement;
    if (!s || ui.sheet || a === 'timer-add' || a === 'timer-stop') return false;
    if (!f || f.tagName !== 'INPUT' || !f.dataset || !f.dataset.set || f.value === '' || (f.validity && f.validity.badInput)) return false;
    const ei = Number(f.dataset.ei), si = Number(f.dataset.si), e = s.exercises[ei], x = e && e.sets[si]; if (!x) return false;
    if (d.ei === f.dataset.ei && d.si === f.dataset.si && a === 'done' && !x.done) return false; // the tick that logs it reads the field itself; "Undo set" and its rating would drop it, so they ask too (A15-C4-01, A15-R4-01)
    const isW = f.dataset.set === 'w', v = isW ? cleanW(f.value) : cleanReps(f.value);
    if (v == null || v === (isW ? x.actualW : x.actualReps) || !oddEntry(e, x, isW ? v : null, isW ? null : v)) return false;
    const val = f.value; clearTimeout(typeTimer); pendingType = null;
    try { f.blur(); } catch (err) { /* ignore */ } // closes the keyboard; a browser that sends change on the way out has opened the check already
    if (!(ui.sheet && ui.sheet.kind === 'check')) setField(ei, si, isW ? 'w' : 'r', val);
    resyncSoon(); return true;
  }
  // Decision 15 (A15): on the iPhone a tap on a button does not leave a focused set field (D12), so a sane value typed
  // there was saved as you type but never committed: it did not carry to the later sets as it does on a desktop. Before a
  // session button acts, the field is left first, as a desktop click does. That row's tick when it logs the set reads the
  // field itself; its rating is left here too, before openRpe (A15-AR-03); the rest bar redraws nothing under it. A browser that sends change on the
  // way out commits the value; for one that does not, the same commit is made here. A typo check that this opens takes
  // the tap. A questioned value never reaches this: heldSlip has asked about it first.
  let fieldIn = null; // the set field that has the focus, and its value when it got it or was last committed
  document.addEventListener('focusin', (ev) => { const t = ev.target; fieldIn = t && t.dataset && t.dataset.set ? { el: t, v: t.value } : null; });
  // The typo check already open for this field's very value: a tick opened it, and the focus moving into it is what
  // left the field (a change on the way out, or "Fix it"'s re-check). That check's answer decides; asking again would
  // forget the tick, so "Keep" or "Use" stored the value and left the set unticked (C1P5-01).
  function askedAlready(t) { const sh = ui.sheet; return !!(sh && sh.kind === 'check' && sh.odd && sh.ei === Number(t.dataset.ei) && sh.si === Number(t.dataset.si) && sh.odd.field === t.dataset.set && String(sh.odd.typed) === t.value); }
  function commitSet(t) { // what a change event on a set field does
    delete t.dataset.recheck; clearTimeout(typeTimer); pendingType = null; if (fieldIn && fieldIn.el === t) fieldIn.v = t.value;
    // the number put there below, not one you typed
    const own = t.kept === t.value; t.kept = null; if (own) return;
    if (t.validity && t.validity.badInput) { toast('Use digits and one decimal point'); return; }
    if (askedAlready(t)) return;
    const ei = Number(t.dataset.ei), si = Number(t.dataset.si), isW = t.dataset.set === 'w'; setField(ei, si, t.dataset.set, t.value);
    // The field then shows what was kept: 6.5 reps are logged as 7, and a weight cleared is the plan's again. Not while a typo check asks about it.
    const e = state.current && state.current.exercises[ei], x = e && e.sets[si]; if (!x || !t.isConnected || (ui.sheet && ui.sheet.kind === 'check')) return;
    const v = isW ? (x.actualW != null ? x.actualW : x.w) : x.actualReps, kept = v == null ? '' : String(v); if (t.value === kept) return;
    t.value = t.kept = kept; if (fieldIn && fieldIn.el === t) fieldIn.v = kept; if (isW) plateNote(ei, si, e, v);
  }
  // The same for a number typed in Settings (iPhone: a tap on a chip or a checkbox does not leave the field, and the redraw
  // then removed it with the number in it): it is committed before the tap acts, as a desktop click commits it.
  let settingIn = null;
  document.addEventListener('focusin', (ev) => { const t = ev.target; settingIn = t && t.tagName === 'INPUT' && t.type !== 'checkbox' && t.dataset && t.dataset.setting ? { el: t, v: t.value } : null; });
  function leaveSetting(to) {
    const f = document.activeElement, was = settingIn; if (!was || was.el !== f || f === to) return;
    try { f.blur(); } catch (e) { /* ignore */ }
    if (was.el.value !== was.v) commitSetting(was.el, was); // no change event came on the way out
    settingIn = null; resyncSoon();
  }
  function commitSetting(t, was) { // what a change event on a Settings control does
    was = was || settingIn; if (was && was.el === t) was.v = t.value;
    const hadPending = !!ui.pendingMax;
    const r = applySetting(t.dataset.setting, t.type === 'checkbox' ? t.checked : t.value);
    // Re-render for taps (selects, checkboxes) and for a value that needs an answer; for typed
    // fields only refresh the dependent text, so the next tap after leaving a field is not
    // swallowed by a rebuild. A value that was refused or clamped shows what was kept.
    if (t.tagName === 'SELECT' || t.type === 'checkbox' || r === 'confirm' || (hadPending && !ui.pendingMax)) render();
    else {
      if (r === 'reset') { const k = t.dataset.setting; t.value = k.startsWith('1rm:') ? state.lifts[k.split(':')[1]].oneRM : k.startsWith('acc:') ? (state.acc[k.slice(4)] || { weight: '' }).weight : state.settings[k]; if (was && was.el === t) was.v = t.value; }
      const el = $('#tm-line'); if (el) el.textContent = tmLine();
      if (view === 'settings') syncFoldSums(renderSettings());
    }
  }
  function leaveField(a, d) {
    const f = document.activeElement;
    if (!state.current || ui.sheet || a === 'timer-add' || a === 'timer-stop') return false;
    if (!f || f.tagName !== 'INPUT' || !f.dataset || !f.dataset.set) return false;
    const e = state.current.exercises[Number(f.dataset.ei)], x = e && e.sets[Number(f.dataset.si)];
    if (a === 'done' && !(x && x.done) && d.ei === f.dataset.ei && d.si === f.dataset.si) { // the tick that logs the set reads the field; "Undo set" does not (A15-AR-01), and the rating's own blur commits only where the browser sends change (A15-AR-03)
      // Except a first weight for sets that have none (an accessory with no plan yet): left uncommitted, it reached no
      // later set, and each asked "Enter the weight first". It is committed first, as a desktop click does (C1P6-06). So is one typed
      // over a weight the later sets carry: no correction moves those, so they stayed 30 lb over the set just lifted.
      const v = f.dataset.set === 'w' && f.value !== '' && !(f.validity && f.validity.badInput) ? cleanW(f.value) : null, si = Number(f.dataset.si);
      if (v == null || !x || x.kind !== 'work' || !e.sets.some((y, j) => j > si && !y.done && y.kind === 'work' && (y.w == null && y.actualW == null || y.carriedFrom != null && y.carriedFrom <= si)) || oddEntry(e, x, v, null)) return false;
    }
    try { f.blur(); } catch (e) { /* ignore */ }
    if (fieldIn && fieldIn.el === f && f.value !== fieldIn.v) commitSet(f); // no change event came on the way out
    fieldIn = null; resyncSoon();
    return !!(ui.sheet && ui.sheet.kind === 'check');
  }
  function fixField(inp, v) {
    if (!inp) return;
    inp.value = String(v); inp.dataset.recheck = '1';
    try { inp.focus(); } catch (e) { /* ignore */ }
  }
  document.addEventListener('focusout', (ev) => {
    const t = ev.target;
    if (!t || !t.dataset || !t.dataset.recheck) return;
    delete t.dataset.recheck;
    if (!t.dataset.set || !state.current || (t.validity && t.validity.badInput)) return;
    clearTimeout(typeTimer); pendingType = null; if (fieldIn && fieldIn.el === t) fieldIn.v = t.value;
    if (askedAlready(t)) return;
    setField(Number(t.dataset.ei), Number(t.dataset.si), t.dataset.set, t.value);
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.draft) { const dr = draft(); dr[t.dataset.draft] = t.type === 'checkbox' ? t.checked : t.value; return; }
    if (t.dataset.calc) { const [l, k] = t.dataset.calc.split(':'); const dr = draft(); dr.calc[l] = dr.calc[l] || {}; dr.calc[l][k] = t.value; return; }
    if (t.dataset.set) { commitSet(t); return; }
    if (t.dataset.setting) { if (t.type === 'checkbox' || t.tagName === 'SELECT') leaveSetting(t); commitSetting(t); return; }
    if (t.dataset.action === 'import-file') { restoreFromFile(t); return; }
    if (t.dataset.edit) { applyEditField(t); return; }
    if (t.dataset.backfill && ui.backfill) { ui.backfill[t.dataset.backfill] = t.value; return; }
    if (t.dataset.action === 'swap') { swapExercise(Number(t.dataset.ei), t.value); return; }
    if (t.dataset.action === 'notes') { state.current.notes = t.value.slice(0, 1000); save(); return; }
    if (['next-block', 'dial', 'pin-swap', 'energy'].includes(t.dataset.action)) state.undo = null;
    if (t.dataset.action === 'energy') { // eating under, at or over maintenance: the engine's energy rules read it from the next session built
      const res = E.setEnergy(state, t.value, todayISO());
      if (res) {
        const dial = state.program.volumeDial || 0, dialNote = dial < 0 && res.to !== 'deficit' ? ` The volume dial is still at ${dial}: raise it here once you feel recovered.` : '';
        addLog(res.to === 'deficit' ? 'Eating set to a deficit: one set fewer on each barbell lift, none added, loads kept.'
          : (res.to === 'surplus' ? 'Eating set to a surplus: the plan as written; after a clean week an earned set need not wait.' : 'Eating set to maintenance: the plan as written.')
            + (res.eased ? ` Back from the deficit in two steps: the main lifts get their set back ${state.program.special ? 'when the block picks up again' : 'now'}, the second lifts after ` + (state.program.easeBack > E.DAYS.length ? 'Build week 3, when the plan adds a set of its own.' : 'one pass through the days.') : '') + (res.cleared ? ' Sets earned before the deficit are earned again, not brought back mid-block.' : '') + dialNote);
        if (state.current && state.current.phase !== 'edit') toast('Applies from the next session');
        save(); render();
      }
      return;
    }
    if (t.dataset.action === 'next-block') { state.program.nextBlockOverride = t.value === '' ? null : Number(t.value); save(); render(); return; } // a select, like the dial: the Undo it cleared goes too
    if (t.dataset.action === 'dial') { const v = Math.max(E.TUNE.dial.min, Math.min(E.TUNE.dial.max, Math.round(Number(t.value)) || 0)); if (v !== (state.program.volumeDial || 0)) { state.program.volumeDial = v; addLog(`Volume dial set to ${v > 0 ? '+' : ''}${v} by hand.`); save(); render(); } return; }
    if (t.dataset.action === 'pin-swap') { if (t.value === '') delete state.program.swaps[t.dataset.k]; else state.program.swaps[t.dataset.k] = t.value; save(); render(); return; }
  });
  // iOS swallows a tap made while the page is still gliding after a flick: it only stops the glide,
  // and no click follows. That is right for page content, but the tab bar and the rest timer are
  // fixed controls, so they act on the touch itself: a touch that lifts within 10px of where it
  // started, on the same button, is a tap. preventDefault stops the browser's own click from
  // following, so it never fires twice.
  // Swipe a set row left to reveal Delete. Horizontal moves only; vertical ones scroll as usual
  // (touch-action: pan-y on the row). One row open at a time; any other touch closes it.
  const SWIPE_W = 84;
  let swipe = null;
  function closeSwipes(except) { document.querySelectorAll('.set.open').forEach(r => { if (r !== except) { r.classList.remove('open'); r.style.removeProperty('--sx'); } }); }
  document.addEventListener('touchstart', (ev) => {
    const row = ev.target.closest && ev.target.closest('.set[data-si]');
    closeSwipes(row);
    if (!row || ev.touches.length !== 1 || ev.target.closest('.swipe-del')) { swipe = null; return; }
    swipe = { row, x: ev.touches[0].clientX, y: ev.touches[0].clientY, base: row.classList.contains('open') ? -SWIPE_W : 0, mode: null };
  }, { passive: true });
  document.addEventListener('touchmove', (ev) => {
    if (!swipe) return;
    const p = ev.touches[0], dx = p.clientX - swipe.x, dy = p.clientY - swipe.y;
    if (!swipe.mode) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; swipe.mode = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll'; if (swipe.mode === 'swipe') swipe.row.classList.add('swiping'); }
    if (swipe.mode !== 'swipe') return;
    const sx = Math.max(-SWIPE_W - 16, Math.min(0, swipe.base + dx));
    swipe.row.style.setProperty('--sx', sx + 'px');
  }, { passive: true });
  const endSwipe = () => {
    const s = swipe; swipe = null; if (!s || s.mode !== 'swipe') return;
    const sx = parseFloat(s.row.style.getPropertyValue('--sx')) || 0;
    s.row.classList.remove('swiping');
    if (sx < -SWIPE_W / 2) { s.row.classList.add('open'); s.row.style.setProperty('--sx', -SWIPE_W + 'px'); }
    else { s.row.classList.remove('open'); s.row.style.removeProperty('--sx'); }
  };
  document.addEventListener('touchend', endSwipe, { passive: true });
  document.addEventListener('touchcancel', endSwipe, { passive: true });
  const FAST = '#tabbar button, #timer button';
  let fastTap = null;
  document.addEventListener('touchstart', (ev) => {
    const el = ev.target.closest && ev.target.closest(FAST);
    fastTap = el && ev.touches.length === 1 ? { el, x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchmove', (ev) => {
    if (!fastTap) return; const p = ev.touches[0];
    if (Math.abs(p.clientX - fastTap.x) > 10 || Math.abs(p.clientY - fastTap.y) > 10) fastTap = null;
  }, { passive: true });
  document.addEventListener('touchcancel', () => { fastTap = null; }, { passive: true });
  document.addEventListener('touchend', (ev) => {
    const f = fastTap; fastTap = null; if (!f) return;
    const p = ev.changedTouches[0];
    if (Math.abs(p.clientX - f.x) > 10 || Math.abs(p.clientY - f.y) > 10) return;
    const hit = document.elementFromPoint(p.clientX, p.clientY);
    if (!hit || hit.closest(FAST) !== f.el) return;
    ev.preventDefault();
    if (heldSlip('', {})) return; // a value the typo check would question asks before a tab or the rest bar acts (A15-R4-01)
    const act = document.activeElement;
    leaveSetting(null);
    if (act && act !== document.body && typeof act.blur === 'function') { act.blur(); if (fieldIn && fieldIn.el === act && act.value !== fieldIn.v) commitSet(act); fieldIn = null; } // no change event came on the way out: a sane typed value is committed (and carries), as leaveField does for every other tap (C1P6-03)
    if (ui.sheet && ui.sheet.kind === 'check') return; // that commit asked about it: the answer comes first
    if (state && state.current) unlockAudio();
    f.el.click();
  }, { passive: false });
  let typeTimer = null, pendingType = null, notesTimer = null;
  function applyPendingType(commit) {
    clearTimeout(typeTimer); typeTimer = null;
    const p = pendingType; pendingType = null;
    if (p && state.current && state.current.exercises[p.ei]) setField(p.ei, p.si, p.which, p.val, !commit);
  }
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.draft && t.type !== 'checkbox') draft()[t.dataset.draft] = t.value;
    if (t.dataset.calc) { const [l, k] = t.dataset.calc.split(':'); const dr = draft(); dr.calc[l] = dr.calc[l] || {}; dr.calc[l][k] = t.value; }
    // Save set inputs as you type, so a closed app mid-entry loses nothing.
    if (t.dataset.set && state.current) {
      // typed by you from here on (commitSet)
      t.kept = null;
      if (t.validity && t.validity.badInput) return;
      const at = { ei: Number(t.dataset.ei), si: Number(t.dataset.si), which: t.dataset.set };
      if (pendingType && (pendingType.ei !== at.ei || pendingType.si !== at.si || pendingType.which !== at.which)) applyPendingType(); // another field still waiting for its pause is saved first, not replaced (C2P2-01)
      clearTimeout(typeTimer); pendingType = Object.assign(at, { val: t.value }); typeTimer = setTimeout(applyPendingType, 350);
    }
    if (t.dataset.edit) applyEditField(t);
    // Notes save as you type too (they used to wait for the box to lose focus).
    if (t.dataset.action === 'notes' && state.current) { state.current.notes = t.value.slice(0, 1000); clearTimeout(notesTimer); notesTimer = setTimeout(() => Store.saveLocal(state), 400); }
  });
  // Closing or switching away from the app: write whatever is half-typed right now. iOS can kill a
  // backgrounded web app without warning, and these events are the last chance to save.
  // Only once the stored data has loaded cleanly: before that (or on the recovery screen) the
  // in-memory state is a blank default, and saving it would overwrite what is on the device.
  let booted = false;
  // ---------- Self-update ----------
  // iOS keeps a home-screen web app alive for days, so it keeps running old code long after a new
  // version is published. Each time the app comes to the front it asks the server which build is
  // current; a different one is loaded by reloading the page, which keeps every bit of data (it all
  // lives in storage). The reload waits for a safe moment: not while typing, and not mid-session
  // unless you tap the banner.
  const BUILD = ((document.querySelector('meta[name="readyset-build"]') || {}).content || '').trim();
  // The day it was built (build.py), only for the answer of "Check for updates".
  const BUILT = (/^\d{4}-\d\d-\d\d$/.exec((document.querySelector('meta[name="readyset-built"]') || {}).content || '') || [''])[0];
  let lastUpdateCheck = 0, reloading = false;
  // Resolves to 'latest' | 'update' | 'guarded' | 'failed' | 'off' | 'throttled'.
  function checkForUpdate(force) {
    if (!BUILD || !location.protocol.startsWith('http') || reloading) return Promise.resolve('off');
    if (!force && Date.now() - lastUpdateCheck < 60000) return Promise.resolve('throttled');
    lastUpdateCheck = Date.now();
    return fetch('./version.txt', { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }).then(r => (r.ok ? r.text() : '')).then(v => {
      v = (v || '').trim();
      if (!/^[a-f0-9]{6,64}$/.test(v)) return 'failed';
      if (v === BUILD) { if (ui.updateReady) { ui.updateReady = null; const bar = $('#update-bar'); if (bar) keepScrollSpot(() => bar.remove()); } return 'latest'; } // an update taken back (the server is on this build again): its bar goes (C1P8-02)
      // Reloaded for this version already and still running the old one (a stale cache in the way):
      // do not loop. The next launch, or the next change on the server, tries again.
      try { const g = JSON.parse(sessionStorage.getItem('rs-reloaded-for') || 'null'); if (g && g.v === v && Date.now() - g.at < 600000) return 'guarded'; } catch (e) { /* an older format */ }
      ui.updateReady = v;
      try { if (navigator.serviceWorker && !(state && state.current)) navigator.serviceWorker.getRegistration().then(reg => reg && reg.update()).catch(() => {}); } catch (e) { /* ignore */ }
      applyUpdateIfSafe();
      return 'update';
    }).catch(() => 'failed');
  }
  // Anything that lives only in memory (a check-in in progress, a half-filled setup, a session, the
  // RPE sheet, a restore waiting for confirmation, a focused field) makes the update wait for a tap.
  function updateBusy() {
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    return !!(typing || sharing || !state || state.current || !state.setupDone || ui.checkin || ui.backfill || ui.pendingRestore || ui.sheet || ui.confirm || ui.showImport || ui.setupRestore || ui.confirmDel);
  }
  function applyUpdateIfSafe(byTap) {
    if (!ui.updateReady || reloading) return;
    if (!byTap && document.visibilityState !== 'visible') return;
    if (!byTap && updateBusy()) { renderUpdateBar(); return; }
    reloading = true;
    // The service worker serves its stored copy, so that copy is refreshed first, and the reload
    // happens only with the new page in hand: nothing else would change, and a running page is never
    // given up for nothing. The page stays usable during the wait, however slow the signal.
    let gone = false;
    const go = (fresh) => {
      if (gone) return; gone = true;
      if (!fresh) { reloading = false; renderUpdateBar(); if (byTap) toast('Update not downloaded yet. Try again in a moment.'); return; }
      if (!byTap && (updateBusy() || document.visibilityState !== 'visible')) { reloading = false; renderUpdateBar(); return; } // something started while the copy was refreshing
      saveNow(); keepScreen();
      try { sessionStorage.setItem('rs-reloaded-for', JSON.stringify({ v: String(ui.updateReady), at: Date.now() })); } catch (e) { /* ignore */ }
      setTimeout(() => location.reload(), 50);
    };
    fetch(location.pathname, { cache: 'no-cache' }).then(r => r.text()).then(t => go(t.includes('<meta name="readyset-build"') && !t.includes(`content="${BUILD}"`)), () => go(false));
    setTimeout(() => go(false), 20000);
  }
  function renderUpdateBar() {
    if (!ui.updateReady || $('#update-bar')) return;
    const bar = document.createElement('div'); bar.id = 'update-bar'; bar.className = 'update-bar';
    bar.innerHTML = `<span>${esc(updateBarText())}</span><button class="btn sm" data-action="apply-update">Update now</button>`;
    const app = $('#app'); if (app) keepScrollSpot(() => app.insertBefore(bar, app.firstChild));
  }
  // What a reload keeps for this tab: the tab you are on, and a half-answered check-in or a past session being
  // set up (they live only in memory). An update's reload and a reload onto another window's save (C1P8-01).
  function keepScreen() { try { sessionStorage.setItem('rs-view', view); sessionStorage.setItem('rs-ui', JSON.stringify({ checkin: ui.checkin && !ui.checkin.result ? ui.checkin : null, backfill: ui.backfill || null })); } catch (e) { /* ignore */ } }
  function updateBarText() { return state && state.current ? 'New version ready. Your sets are saved; it installs when you finish, or tap now.' : 'New version ready. Everything is saved.'; }
  // The bar outlives the screen it was drawn on: a session started or finished since then changes what it says.
  function syncUpdateBar() { const sp = $('#update-bar span'); if (sp) { const t = updateBarText(); if (sp.textContent !== t) sp.textContent = t; } }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (booted && state && lastRenderDay && lastRenderDay !== todayISO() && !ui.sheet && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) render();
    checkForUpdate(false).then(r => { if (ui.updateReady && r !== 'update') applyUpdateIfSafe(); }); // a waiting update is asked about again (it may have been taken back), then installed if idle
  });
  setInterval(() => { if (document.visibilityState === 'visible') checkForUpdate(false); }, 30 * 60000);
  // A new service worker taking over is a hint, not proof (the first install and a page that already
  // loaded the new build both fire it): confirm against version.txt before doing anything.
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('controllerchange', () => { armSw(); lastUpdateCheck = 0; checkForUpdate(true); }); // armSw also resends a cancel lost during the swap
  function saveNow() {
    if (!state || !booted) return;
    if (!state.setupDone && !state.sessions.length) return; // a blank state never saves itself on the way out
    try {
      applyPendingType(true);
      clearTimeout(notesTimer); notesTimer = null;
      try { sessionStorage.setItem('rs-scroll', JSON.stringify({ view, y: scroller().scrollTop, ts: ui.todayScroll || 0, id: state.current ? state.current.id + ':' + state.current.phase : '' })); sessionStorage.setItem('rs-sheet', ui.sheet && !ui.sheet.kind ? JSON.stringify(ui.sheet) : ''); } catch (e) { /* ignore */ }
      const n = $('#sess-notes'); if (n && state.current) state.current.notes = n.value.slice(0, 1000);
      Store.saveLocal(state, state.updatedAt !== Store.fullAt); Store.flush(); // the uncached pack once per change (a close sends hidden and pagehide; a rest spent in another app, several hides)
    } catch (e) { /* never block closing */ }
  }
  document.addEventListener('touchend', () => { if (booted && state && state.current) { unlockAudio(); keepAwake(); } }, { passive: true }); // iOS wants a gesture for both, and a page it reopened has had none
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
  window.addEventListener('pagehide', saveNow);
  // Two windows. A window that is behind (Store.stale) shows older data, so nothing may be built on it:
  // it reloads onto the newer copy when it comes back to the front, or at the first tap or key in it.
  // Until then it saves nothing, so closing, hiding or touching it cannot undo the other window's sets.
  function refreshStale() {
    if (!Store.stale || !booted) return;
    reloading = true; booted = false; // booted off: this page must not save its older copy on the way out
    try { sessionStorage.setItem('rs-view', view); sessionStorage.setItem('rs-caught-up', '1'); } catch (x) { /* ignore */ }
    location.reload();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshStale(); });
  for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, (ev) => { if (ev.isTrusted) refreshStale(); }, { capture: true, passive: true });
  window.addEventListener('storage', (e) => {
    if (e.key !== Store.key || !booted) return; // not `reloading`: a pending update download must still see another window's save, or its exit save would put the older copy back (booted is off on every reload this handler or refreshStale starts)
    seeStored(e);
  });
  // Another window stored e.newValue: a storage event, or a save made while this page waited for the account.
  function seeStored(e) {
    Store.adoptPending();
    if (e.newValue === Store.last) return; // the very bytes this window last read or wrote (or adopted at boot)
    Store.last = null; // what is on disk is not ours any more: the next save writes again
    if (!e.newValue) return;
    let up = 0; try { up = (JSON.parse(e.newValue) || {}).updatedAt || 0; } catch (x) { return; }
    if (up < (state.updatedAt || 0)) return; // an older copy: this window's next save puts the newer one back. The same time with other bytes is newer too: notes and fields save as they are typed without moving the time
    if (!state.current) { reloading = true; booted = false; keepScreen(); location.reload(); } // booted off: this page must not save its older copy on the way out
    else { Store.stale = true; if (document.visibilityState === 'visible') toast('Changed in another ReadySet window. This one reloads when you use it.'); } // a session is open here: not reloaded under you, but held (see refreshStale)
  }

  // ---------- Boot ----------
  async function boot() {
    let h = (location.hash || '').replace('#', '');
    try { const v = sessionStorage.getItem('rs-view'); if (v) { h = v; sessionStorage.removeItem('rs-view'); } else { const sv = JSON.parse(sessionStorage.getItem('rs-scroll') || 'null'); if (sv && sv.view && sv.id) { h = sv.view; ui.todayScroll = sv.ts || 0; } } } catch (e) { /* ignore */ } // iOS reopened the page mid-session: the tab you were on
    if (['today', 'program', 'history', 'settings'].includes(h)) view = h;
    state = E.defaultState();
    $('#main').innerHTML = '<p class="empty">Loading…</p>';
    let loaded = null;
    try { loaded = await Store.init(); } catch (e) { loaded = null; }
    if (Store.unreadable) { try { localStorage.setItem(Store.key + '.unreadable', Store.unreadable); } catch (e) { /* no room */ } }
    if (!loaded && Store.unreadable) { recoveryCard(new Error('The stored data could not be read.'), Store.unreadable); return; }
    try {
      if (loaded) { state = cleanState(loaded, true); Store.adoptSoon(state); }
      const moved = Store.moved(); if (moved !== undefined) { seeStored({ newValue: moved }); if (reloading) return; } // before migrate(), which may save
      migrate();
      render();
      booted = true;
      if (Store.held) { const send = Store.held; Store.held = null; send(); } // pushAll and pushSession send nothing while behind
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch (e) { /* not available */ }
    } catch (e) {
      // Never leave a dead page: whatever is stored can still be copied out or replaced.
      recoveryCard(e);
      return;
    }
    if (state.current && state.current.phase === 'lift' && state.timer) resumeTimer(); else postSw({ type: 'rest-cancel' });
    if (document.visibilityState === 'visible') clearRestNotes();
    keepAwake(); // lifting
    // Back where you were: after an update or iOS reopening the app, the same screen position (or,
    // in a session, the set you are on) and a half-answered check-in.
    try {
      const sv = JSON.parse(sessionStorage.getItem('rs-scroll') || 'null'); sessionStorage.removeItem('rs-scroll');
      const keyNow = state.current ? state.current.id + ':' + state.current.phase : '';
      const restoreSpot = () => {
        if (sv && sv.view === view && sv.id === keyNow && sv.y > 0) scrollToY(sv.y);
        else if (state.current && state.current.phase === 'lift' && view === 'today') { const el = document.querySelector('.set.next') || document.querySelector('.ex:not(.collapsed)'); if (el) { const sc = scroller(); scrollToY(sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - sc.clientHeight * 0.3); } }
      };
      restoreSpot();
      if (document.fonts && document.fonts.status === 'loading') { // the real fonts re-wrap the text: put the spot back, unless you have already touched the page
        const y = scroller().scrollTop; let touched = false;
        document.addEventListener('touchstart', () => { touched = true; }, { once: true, passive: true, capture: true });
        document.fonts.ready.then(() => { if (!touched && scroller().scrollTop === y) restoreSpot(); }).catch(() => {});
      }
      const su = JSON.parse(sessionStorage.getItem('rs-ui') || 'null'); sessionStorage.removeItem('rs-ui');
      if (su && !state.current) { if (su.checkin && Date.now() - (su.checkin.at || 0) < 3 * 3600000) ui.checkin = su.checkin; if (su.backfill) ui.backfill = su.backfill; if (ui.checkin || ui.backfill) render(); }
    } catch (e) { /* nothing to restore */ }
    try { const sh = JSON.parse(sessionStorage.getItem('rs-sheet') || 'null'); sessionStorage.removeItem('rs-sheet'); if (sh && state.current) { const ex = state.current.exercises[sh.ei], x = ex && ex.sets[sh.si]; if (x && x.done && x.rpe == null) { ui.sheet = sh; renderSheet(); } } } catch (e) { /* nothing to restore */ }
    try { localStorage.removeItem(Store.key + '.opens'); } catch (e) { /* the counts the Settings footer once showed (removed 2026-12-15): nothing reads them now */ }
    try { if (sessionStorage.getItem('rs-caught-up')) { sessionStorage.removeItem('rs-caught-up'); toast('Reloaded with the changes from your other ReadySet window.'); } } catch (e) { /* ignore */ }
    setTimeout(() => checkForUpdate(true), 3000);
  }
  function recoveryCard(err, rawIn) {
    const raw = rawIn || (() => { try { return localStorage.getItem(Store.key) || ''; } catch (e) { return ''; } })();
    showChrome(false);
    $('#main').innerHTML = `<div class="card"><h2>Something in the saved data could not be read</h2>
      <p class="small muted">${esc(String(err && err.message || err))}</p>
      <p>Your stored data is below. Copy it somewhere safe, then tap Start over; the setup screen can then restore a backup.</p>
      <label class="f">Stored data<textarea id="recovery-text" rows="5" readonly>${esc(raw)}</textarea></label>
      <div class="btnrow"><button class="btn" id="recovery-copy">Copy stored data</button><button class="btn danger" id="recovery-reset">Start over</button></div></div>`;
    $('#recovery-copy').addEventListener('click', () => { const ta = $('#recovery-text'); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ } const said = (y) => toast(y ? 'Copied' : 'Could not copy. The text is selected: copy it by hand.'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(raw).then(() => said(true), () => said(ok)); else said(ok); }); // say Copied only when a copy worked
    let sure = false;
    $('#recovery-reset').addEventListener('click', (ev) => { if (!sure) { sure = true; ev.target.textContent = 'Erase it: tap again'; return; } booted = false; try { if (raw) localStorage.setItem(Store.key + '.unreadable', raw); } catch (e) { try { localStorage.removeItem(Store.key); localStorage.setItem(Store.key + '.unreadable', raw); } catch (e2) { /* no room for a copy */ } } try { localStorage.removeItem(Store.key); } catch (e) { /* ignore */ } location.reload(); });
  }
  // One-time upgrade steps for data saved by earlier versions.
  function migrate() {
    if (!state.migratedV2 && state.setupDone) {
      // Run every already-logged session through the calibration it never had, oldest first.
      const lines = [];
      for (const sess of state.sessions) {
        if (sess.skipped || sess.calibrated) continue;
        const l = calibrateSession(sess);
        l.forEach(x => { addLog(x); lines.push(`${fmtDate(sess.date)}: ${x}`); });
      }
      if (state.sessions.some(x => !x.skipped)) lines.push(`Maxes now: squat ${state.lifts.squat.oneRM}, bench ${state.lifts.bench.oneRM}, deadlift ${state.lifts.deadlift.oneRM}. From here on they calibrate after every session.`);
      if (lines.length) state.lastReport = { title: 'Your logged sessions, re-read by the new calibration', lines };
      state.migratedV2 = true; save();
    }
  }
  boot();
})();
