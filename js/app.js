// ── APP STATE ──────────────────────────────────────────────
const State = {
  userName:   '',
  roomCode:   '',
  isHost:     false,
  hostPeerId: '',
  myPeerId:   '',
};

// ── APP CONTROLLER ─────────────────────────────────────────
const App = (() => {

  // ── Create Room ───────────────────────────────────────────
  async function createRoom() {
    const uname = document.getElementById('uname').value.trim();
    const rname = document.getElementById('rname').value.trim()
                    .toUpperCase().replace(/\s+/g, '-');

    if (!uname) { UI.showError('Enter your display name'); return; }

    State.userName = uname;
    State.roomCode = rname || ('ROOM-' + randomCode());
    State.isHost   = true;

    const peerId = CONFIG.ROOM_PREFIX + State.roomCode;

    UI.showStatus('Creating room...');
    try {
      State.myPeerId = await PeerManager.init(peerId);
    } catch (e) {
      UI.showError(e.message || 'Could not create room. Try a different name.');
      UI.clearStatus();
      return;
    }

    UI.clearStatus();
    await launch();
    Chat.addSysMsg(`Room "${State.roomCode}" created — share the code with friends!`);
    UI.toast(`Room created: ${State.roomCode}`);

    // Auto-fill room code in URL for easy sharing
    history.replaceState({}, '', '?room=' + State.roomCode);
  }

  // ── Join Room ─────────────────────────────────────────────
  async function joinRoom() {
    const uname = document.getElementById('uname').value.trim();
    const code  = document.getElementById('jcode').value.trim().toUpperCase().replace(/\s+/g, '-');

    if (!uname) { UI.showError('Enter your display name'); return; }
    if (!code)  { UI.showError('Enter a room code to join'); return; }

    State.userName   = uname;
    State.roomCode   = code;
    State.isHost     = false;
    State.hostPeerId = CONFIG.ROOM_PREFIX + code;

    // Our own peer ID is random so we don't conflict
    const myId = CONFIG.ROOM_PREFIX + code + '_' + randomCode();

    UI.showStatus('Connecting to room...');
    try {
      State.myPeerId = await PeerManager.init(myId);
    } catch (e) {
      UI.showError(e.message || 'Connection failed');
      UI.clearStatus();
      return;
    }

    UI.clearStatus();
    await launch();

    // Connect to host
    PeerManager.connectToHost(State.hostPeerId);
    Chat.addSysMsg(`Joining room "${State.roomCode}"...`);
    history.replaceState({}, '', '?room=' + State.roomCode);
  }

  // ── Launch App ────────────────────────────────────────────
  async function launch() {
    UI.showApp(State.roomCode);
    await Media.initLocal();
  }

  // ── Leave Room ────────────────────────────────────────────
  function leaveRoom() {
    Media.stopAll();
    PeerManager.destroy();
    UI.showLanding();
    history.replaceState({}, '', window.location.pathname);
    // Reset state
    State.userName   = '';
    State.roomCode   = '';
    State.isHost     = false;
    State.hostPeerId = '';
    State.myPeerId   = '';
  }

  // ── URL param auto-fill (room=CODE in URL) ─────────────────
  function checkUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const room   = params.get('room');
    if (room) {
      document.getElementById('jcode').value = room.toUpperCase();
      UI.toast(`Room code "${room}" pre-filled — enter your name and join!`);
    }
  }

  function randomCode() {
    return Math.random().toString(36).substr(2, 5).toUpperCase();
  }

  return { createRoom, joinRoom, leaveRoom, checkUrlParams };
})();

// ── BOOT ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  App.checkUrlParams();

  // Enter key on join input
  document.getElementById('jcode').addEventListener('keydown', e => {
    if (e.key === 'Enter') App.joinRoom();
  });
  document.getElementById('uname').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const jcode = document.getElementById('jcode').value.trim();
      jcode ? App.joinRoom() : App.createRoom();
    }
  });
});
