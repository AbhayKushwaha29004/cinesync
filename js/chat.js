// ── CHAT ───────────────────────────────────────────────────
const Chat = (() => {

  function sendMsg() {
    const inp = document.getElementById('chat-inp');
    const txt = inp.value.trim();
    if (!txt) return;
    renderMsg(State.userName, txt, true);
    PeerManager.send({ type: 'chat', userName: State.userName, text: txt });
    inp.value = '';
  }

  function sendReact(emoji) {
    renderReact(emoji, true);
    PeerManager.send({ type: 'react', emoji });
  }

  function renderMsg(name, text, isMe) {
    const box = document.getElementById('chat-msgs');
    const idx = UI.getPeerColorIndex(isMe ? 'local' : name);
    const { bg, col } = CONFIG.COLORS[idx % CONFIG.COLORS.length];
    const d = document.createElement('div');
    d.className = 'cmsg' + (isMe ? ' me' : '');
    d.innerHTML = `
      <div class="cmsg-av" style="background:${bg};color:${col}">${name[0].toUpperCase()}</div>
      <div class="cmsg-body">
        <div class="cmsg-name">${name}</div>
        <div class="cmsg-text">${escHtml(text)}</div>
      </div>`;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
  }

  function renderReact(emoji, _isMe) {
    const box = document.getElementById('chat-msgs');
    const d = document.createElement('div');
    d.className = 'react-burst';
    d.textContent = `${emoji} ${emoji} ${emoji}`;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
  }

  function addSysMsg(text, broadcast = false) {
    const box = document.getElementById('chat-msgs');
    const d = document.createElement('div');
    d.className = 'sys-msg';
    d.textContent = text;
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
    if (broadcast) {
      PeerManager.send({ type: 'sys', text });
    }
  }

  function clearChat() {
    const box = document.getElementById('chat-msgs');
    box.innerHTML = '';
  }

  function escHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  return { sendMsg, sendReact, renderMsg, renderReact, addSysMsg, clearChat };
})();
