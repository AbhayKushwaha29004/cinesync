// ── PEER MANAGER ───────────────────────────────────────────
// Handles PeerJS connections, data channels, and call management

const PeerManager = (() => {
  let peer = null;
  let myPeerId = null;
  let roomCode = null;

  // peerId → { conn (DataConnection), call (MediaConnection), stream }
  const peers = {};

  // ── Init ──────────────────────────────────────────────────
  function init(peerId) {
    return new Promise((resolve, reject) => {
      peer = new Peer(peerId, {
        host:   CONFIG.PEER_HOST,
        port:   CONFIG.PEER_PORT,
        path:   CONFIG.PEER_PATH,
        secure: CONFIG.PEER_SECURE,
        debug:  0,
      });

      peer.on('open', (id) => {
        myPeerId = id;
        console.log('[PeerJS] Connected, my ID:', id);
        resolve(id);
      });

      peer.on('error', (err) => {
        console.error('[PeerJS] Error:', err);
        if (err.type === 'unavailable-id') {
          reject(new Error('Room code already taken. Try a different name.'));
        } else if (err.type === 'peer-unavailable') {
          UI.showError('Could not find that room. Check the code and try again.');
        } else if (err.type === 'network') {
          UI.showError('Network error. Check your internet connection.');
        } else {
          reject(err);
        }
      });

      peer.on('disconnected', () => {
        console.warn('[PeerJS] Disconnected — reconnecting...');
        UI.toast('Connection lost — reconnecting...');
        peer.reconnect();
      });

      // Incoming data connection (someone joining our room)
      peer.on('connection', (conn) => {
        console.log('[PeerJS] Incoming connection from:', conn.peer);
        setupDataConnection(conn);
      });

      // Incoming call (someone calling us with their stream)
      peer.on('call', (call) => {
        console.log('[PeerJS] Incoming call from:', call.peer);
        call.answer(Media.getLocalStream());
        setupCallConnection(call, call.peer);
      });
    });
  }

  // ── Connect to a host room ─────────────────────────────────
  function connectToHost(hostPeerId) {
    const conn = peer.connect(hostPeerId, {
      reliable: true,
      metadata: {
        userName: State.userName,
        type: 'join',
      },
    });
    setupDataConnection(conn);

    conn.on('open', () => {
      console.log('[PeerJS] Data channel open to host:', hostPeerId);
      // Call host with our local stream
      callPeer(hostPeerId);
    });
  }

  // ── Call a peer with local stream ──────────────────────────
  function callPeer(remotePeerId) {
    const stream = Media.getLocalStream();
    if (!stream) { console.warn('[PeerJS] No local stream to call with'); return; }
    const call = peer.call(remotePeerId, stream, {
      metadata: { userName: State.userName },
    });
    setupCallConnection(call, remotePeerId);
  }

  // ── Setup data connection ──────────────────────────────────
  function setupDataConnection(conn) {
    const pid = conn.peer;

    conn.on('open', () => {
      if (!peers[pid]) peers[pid] = {};
      peers[pid].conn = conn;
      peers[pid].userName = conn.metadata?.userName || pid;

      // Tell everyone in room about new peer
      if (State.isHost) {
        // Send existing peer list to new joiner
        const peerList = Object.entries(peers)
          .filter(([id]) => id !== pid)
          .map(([id, p]) => ({ id, userName: p.userName || id }));
        conn.send({ type: 'peer-list', peers: peerList, hostName: State.userName });

        // Notify others that new peer joined
        broadcast({ type: 'peer-joined', peerId: pid, userName: peers[pid].userName }, pid);
      }

      UI.addPeer(pid, peers[pid].userName);
      Chat.addSysMsg(`${peers[pid].userName} joined the room`);
    });

    conn.on('data', (data) => {
      handleData(data, pid);
    });

    conn.on('close', () => {
      const name = peers[pid]?.userName || pid;
      Chat.addSysMsg(`${name} left the room`);
      UI.removePeer(pid);
      delete peers[pid];
    });

    conn.on('error', (err) => {
      console.error('[PeerJS] DataConnection error:', err);
    });
  }

  // ── Setup call/media connection ────────────────────────────
  function setupCallConnection(call, remotePeerId) {
    if (!peers[remotePeerId]) peers[remotePeerId] = {};
    peers[remotePeerId].call = call;

    call.on('stream', (remoteStream) => {
      console.log('[PeerJS] Got stream from:', remotePeerId);
      peers[remotePeerId].stream = remoteStream;
      const name = peers[remotePeerId]?.userName || remotePeerId;
      UI.addVideoTile(remotePeerId, name, remoteStream);
    });

    call.on('close', () => {
      UI.removeVideoTile(remotePeerId);
      if (peers[remotePeerId]) peers[remotePeerId].stream = null;
    });
  }

  // ── Handle incoming data messages ─────────────────────────
  function handleData(data, fromPeerId) {
    switch (data.type) {

      case 'peer-list':
        // We joined — host sent us existing peers to connect to
        State.userName = State.userName; // already set
        if (data.hostName) {
          if (!peers[State.hostPeerId]) peers[State.hostPeerId] = {};
          peers[State.hostPeerId].userName = data.hostName;
          UI.addPeer(State.hostPeerId, data.hostName);
        }
        data.peers.forEach(({ id, userName }) => {
          if (!peers[id]) peers[id] = {};
          peers[id].userName = userName;
          UI.addPeer(id, userName);
          // Connect data channel + call them
          const conn = peer.connect(id, { reliable: true, metadata: { userName: State.userName } });
          setupDataConnection(conn);
          conn.on('open', () => callPeer(id));
        });
        break;

      case 'peer-joined':
        // Someone else joined (broadcast by host)
        if (!peers[data.peerId]) peers[data.peerId] = {};
        peers[data.peerId].userName = data.userName;
        break;

      case 'chat':
        Chat.renderMsg(data.userName, data.text, false);
        break;

      case 'react':
        Chat.renderReact(data.emoji, false);
        break;

      case 'sys':
        Chat.addSysMsg(data.text, false);
        break;
    }
  }

  // ── Broadcast to all connected peers ──────────────────────
  function broadcast(data, excludePeerId = null) {
    Object.entries(peers).forEach(([pid, p]) => {
      if (pid === excludePeerId) return;
      if (p.conn && p.conn.open) {
        p.conn.send(data);
      }
    });
  }

  // ── Send to all (from any peer, routes through host if needed)
  function send(data) {
    broadcast(data);
  }

  // ── Destroy ───────────────────────────────────────────────
  function destroy() {
    Object.values(peers).forEach(p => {
      if (p.call) p.call.close();
      if (p.conn) p.conn.close();
    });
    for (const k in peers) delete peers[k];
    if (peer && !peer.destroyed) peer.destroy();
    peer = null;
    myPeerId = null;
  }

  function getPeers() { return peers; }
  function getMyId()  { return myPeerId; }

  return { init, connectToHost, send, broadcast, destroy, getPeers, getMyId };
})();
