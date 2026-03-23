// ── CONFIG ─────────────────────────────────────────────────
const CONFIG = {
  // PeerJS public cloud — free, no account needed
  PEER_HOST:   '0.peerjs.com',
  PEER_PORT:   443,
  PEER_PATH:   '/',
  PEER_SECURE: true,

  // Avatar color palette
  COLORS: [
    { bg: '#7c3aed', col: '#c4b5fd' },
    { bg: '#be185d', col: '#fce7f3' },
    { bg: '#0369a1', col: '#e0f2fe' },
    { bg: '#b45309', col: '#fef3c7' },
    { bg: '#065f46', col: '#d1fae5' },
    { bg: '#6d28d9', col: '#ddd6fe' },
    { bg: '#9f1239', col: '#ffe4e6' },
    { bg: '#1e40af', col: '#bfdbfe' },
  ],

  // Room code prefix so IDs don't clash on PeerJS network
  ROOM_PREFIX: 'cinesync_room_',
};
