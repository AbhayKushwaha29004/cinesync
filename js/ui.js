// ── UI MANAGER ─────────────────────────────────────────────
const UI = (() => {

  // name → color index map
  const colorMap = {};
  let colorIdx   = 0;

  function getPeerColorIndex(key) {
    if (!(key in colorMap)) colorMap[key] = colorIdx++;
    return colorMap[key];
  }

  // ── Video Tiles ───────────────────────────────────────────
  function addVideoTile(id, name, stream, isLocal = false) {
    const grid = document.getElementById('video-grid');
    const existing = document.getElementById('vtile-' + id);
    if (existing) existing.remove();

    const ci = getPeerColorIndex(isLocal ? 'local' : name);
    const { bg, col } = CONFIG.COLORS[ci % CONFIG.COLORS.length];

    const tile = document.createElement('div');
    tile.className = 'vtile';
    tile.id = 'vtile-' + id;

    if (stream && stream.getVideoTracks().length > 0) {
      const vid = document.createElement('video');
      vid.autoplay    = true;
      vid.muted       = isLocal;
      vid.playsInline = true;
      vid.srcObject   = stream;
      tile.appendChild(vid);
    } else {
      tile.innerHTML = `
        <div class="vtile-placeholder">
          <div class="vtile-avatar" style="background:${bg};color:${col}">${name[0].toUpperCase()}</div>
          <div class="vtile-name-ph">${name}</div>
        </div>`;
    }

    // Sharing badge (local only)
    if (isLocal) {
      const badge = document.createElement('div');
      badge.className = 'vtile-sharing-badge';
      badge.id = 'sharing-badge-local';
      badge.textContent = 'SHARING';
      tile.appendChild(badge);
    }

    // Name label
    const label = document.createElement('div');
    label.className = 'vtile-label';
    label.textContent = isLocal ? `${name} (You)` : name;
    tile.appendChild(label);

    grid.appendChild(tile);
    updateGridLayout();
  }

  function removeVideoTile(id) {
    const t = document.getElementById('vtile-' + id);
    if (t) t.remove();
    updateGridLayout();
  }

  function updateGridLayout() {
    const grid  = document.getElementById('video-grid');
    const count = grid.querySelectorAll('.vtile').length;
    grid.className = 'video-grid ' + (
      count <= 1 ? 'layout-1' :
      count === 2 ? 'layout-2' :
      count === 3 ? 'layout-3' : 'layout-4'
    );
  }

  // ── Screen Preview ────────────────────────────────────────
  function showScreenPreview(stream) {
    const existing = document.getElementById('screen-preview');
    if (existing) existing.remove();

    const wrap = document.createElement('div');
    wrap.className = 'screen-preview';
    wrap.id = 'screen-preview';

    const lbl = document.createElement('div');
    lbl.className = 'screen-preview-lbl';
    lbl.textContent = 'SHARING';
    wrap.appendChild(lbl);

    const vid = document.createElement('video');
    vid.autoplay = true;
    vid.muted    = true;
    vid.playsInline = true;
    vid.srcObject = stream;
    wrap.appendChild(vid);

    document.getElementById('video-grid').appendChild(wrap);
  }

  // ── Participants ──────────────────────────────────────────
  // key → { name, isLocal }
  const peerList = {};

  function addPeer(id, name) {
    peerList[id] = { name, isLocal: false };
    renderParticipants();
    updateAvatarStack();
    updatePeerCount();
  }

  function removePeer(id) {
    delete peerList[id];
    renderParticipants();
    updateAvatarStack();
    updatePeerCount();
  }

  function renderParticipants() {
    const list = document.getElementById('participants-list');
    list.innerHTML = '';

    // Self first
    const selfCi = getPeerColorIndex('local');
    const selfC  = CONFIG.COLORS[selfCi % CONFIG.COLORS.length];
    list.innerHTML += participantHTML('local', State.userName, selfC.bg, selfC.col, true);

    // Others
    Object.entries(peerList).forEach(([id, p]) => {
      const ci = getPeerColorIndex(p.name);
      const c  = CONFIG.COLORS[ci % CONFIG.COLORS.length];
      list.innerHTML += participantHTML(id, p.name, c.bg, c.col, false);
    });
  }

  function participantHTML(id, name, bg, col, isMe) {
    const ring   = isMe ? ' online-ring' : '';
    const status = isMe
      ? (Media.isMicOn() && Media.isCamOn() ? 'Mic & Camera on' : 'Active')
      : 'In room';
    const icons  = isMe
      ? `${Media.isMicOn() ? '🎙️' : '🔇'} ${Media.isCamOn() ? '📷' : '🚫'}`
      : '';
    return `
      <div class="participant">
        <div class="p-av${ring}" style="background:${bg};color:${col}">${name[0].toUpperCase()}</div>
        <div class="p-info">
          <div class="p-name">${name}${isMe ? ' (You)' : ''}</div>
          <div class="p-status">${status}</div>
        </div>
        <div class="p-icons">${icons}</div>
      </div>`;
  }

  function updateParticipants() { renderParticipants(); }

  function updateAvatarStack() {
    const stack = document.getElementById('av-stack');
    stack.innerHTML = '';

    const all = [
      { key: 'local', name: State.userName, isMe: true },
      ...Object.entries(peerList).map(([id, p]) => ({ key: p.name, name: p.name, isMe: false })),
    ];

    all.slice(0, 6).forEach(({ key, name, isMe }) => {
      const ci = getPeerColorIndex(key);
      const { bg, col } = CONFIG.COLORS[ci % CONFIG.COLORS.length];
      const ring = isMe ? ' online-ring' : '';
      const av   = document.createElement('div');
      av.className = `av${ring}`;
      av.style.cssText = `background:${bg};color:${col}`;
      av.title = name;
      av.textContent = name[0].toUpperCase();
      stack.appendChild(av);
    });
  }

  function updatePeerCount() {
    const total = 1 + Object.keys(peerList).length;
    document.getElementById('peer-count').textContent = `👤 ${total}`;
  }

  // ── Tabs ──────────────────────────────────────────────────
  function switchTab(t) {
    document.getElementById('tab-chat').classList.toggle('active', t === 'chat');
    document.getElementById('tab-people').classList.toggle('active', t === 'people');
    document.getElementById('panel-chat').style.display   = t === 'chat'   ? 'flex' : 'none';
    document.getElementById('panel-people').style.display = t === 'people' ? 'flex' : 'none';
  }

  // ── Invite Modal ──────────────────────────────────────────
  function openInvite() {
    document.getElementById('invite-code-display').textContent = State.roomCode || '—';
    document.getElementById('invite-link-txt').textContent     = window.location.href + '?room=' + State.roomCode;
    document.getElementById('invite-overlay').classList.add('open');
  }
  function closeInvite() {
    document.getElementById('invite-overlay').classList.remove('open');
  }
  function copyLink() {
    const link = window.location.href.split('?')[0] + '?room=' + State.roomCode;
    navigator.clipboard.writeText(link).catch(() => {});
    toast('Link copied! 🔗 Share it with friends');
    closeInvite();
  }

  // ── Toast ─────────────────────────────────────────────────
  let toastTimer;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  // ── Errors ────────────────────────────────────────────────
  function showError(msg) {
    const el = document.getElementById('landing-err');
    if (el) el.textContent = msg;
    setTimeout(() => { if (el) el.textContent = ''; }, 4000);
  }
  function showStatus(msg) {
    const el = document.getElementById('landing-status');
    if (el) el.textContent = msg;
  }
  function clearStatus() {
    const el = document.getElementById('landing-status');
    if (el) el.textContent = '';
  }

  // ── Clock ─────────────────────────────────────────────────
  let elapsed = 0, clockInterval = null;
  function startClock() {
    elapsed = 0;
    clearInterval(clockInterval);
    clockInterval = setInterval(() => {
      elapsed++;
      const h = Math.floor(elapsed / 3600);
      const m = Math.floor((elapsed % 3600) / 60);
      const s = elapsed % 60;
      const pad = n => String(n).padStart(2, '0');
      document.getElementById('time-label').textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
    }, 1000);
  }
  function stopClock() { clearInterval(clockInterval); elapsed = 0; }

  // ── Screen reset ──────────────────────────────────────────
  function showLanding() {
    document.getElementById('app').classList.remove('active');
    document.getElementById('landing').classList.add('active');
    document.getElementById('video-grid').innerHTML = '';
    Chat.clearChat();
    for (const k in peerList) delete peerList[k];
    stopClock();
  }
  function showApp(roomCode) {
    document.getElementById('room-display').textContent = roomCode;
    document.getElementById('landing').classList.remove('active');
    document.getElementById('app').classList.add('active');
    renderParticipants();
    updateAvatarStack();
    updatePeerCount();
    startClock();
  }

  return {
    addVideoTile, removeVideoTile,
    showScreenPreview,
    addPeer, removePeer, updateParticipants,
    switchTab,
    openInvite, closeInvite, copyLink,
    toast, showError, showStatus, clearStatus,
    showLanding, showApp,
    getPeerColorIndex,
  };
})();
