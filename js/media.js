// ── MEDIA MANAGER ──────────────────────────────────────────
const Media = (() => {
  let localStream   = null;
  let screenStream  = null;
  let micOn         = true;
  let camOn         = true;
  let sharing       = false;
  let recording     = false;
  let mediaRecorder = null;
  let recordChunks  = [];

  // ── Init local camera + mic ────────────────────────────────
  async function initLocal() {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      UI.addVideoTile('local', State.userName, localStream, true);
      return localStream;
    } catch (e) {
      console.warn('[Media] Camera/mic denied:', e);
      UI.addVideoTile('local', State.userName, null, true);
      UI.toast('Camera/mic blocked — showing placeholder');
      // Create empty stream so PeerJS calls still work
      localStream = new MediaStream();
      return localStream;
    }
  }

  // ── Mic toggle ────────────────────────────────────────────
  function toggleMic() {
    micOn = !micOn;
    localStream?.getAudioTracks().forEach(t => t.enabled = micOn);
    const btn = document.getElementById('mic-btn');
    btn.textContent = micOn ? '🎙️' : '🔇';
    btn.classList.toggle('active', micOn);
    UI.toast(micOn ? 'Mic on' : 'Mic muted');
    UI.updateParticipants();
  }

  // ── Cam toggle ────────────────────────────────────────────
  function toggleCam() {
    camOn = !camOn;
    localStream?.getVideoTracks().forEach(t => t.enabled = camOn);
    const btn = document.getElementById('cam-btn');
    btn.textContent = camOn ? '📷' : '🚫';
    btn.classList.toggle('active', camOn);
    UI.toast(camOn ? 'Camera on' : 'Camera off');
    UI.updateParticipants();
  }

  // ── Screen / Tab share ────────────────────────────────────
  async function toggleScreenShare() {
    if (sharing) { stopScreenShare(); return; }
    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: true,
      });
      sharing = true;

      const btn = document.getElementById('share-btn');
      btn.classList.add('active', 'screenshare');
      btn.title = 'Stop sharing';

      // Show floating preview
      UI.showScreenPreview(screenStream);

      // Show sharing badge on local tile
      const badge = document.getElementById('sharing-badge-local');
      if (badge) badge.style.display = 'block';

      Chat.addSysMsg(`${State.userName} started screen sharing`);
      PeerManager.send({ type: 'sys', text: `${State.userName} started screen sharing` });
      UI.toast('Screen sharing — friends can see your screen');

      screenStream.getVideoTracks()[0].addEventListener('ended', stopScreenShare);
    } catch (e) {
      if (e.name !== 'NotAllowedError') UI.toast('Screen share error: ' + e.message);
      else UI.toast('Screen share cancelled');
    }
  }

  function stopScreenShare() {
    sharing = false;
    screenStream?.getTracks().forEach(t => t.stop());
    screenStream = null;

    const btn = document.getElementById('share-btn');
    btn.classList.remove('active', 'screenshare');
    btn.title = 'Share screen/tab';

    const preview = document.getElementById('screen-preview');
    if (preview) preview.remove();

    const badge = document.getElementById('sharing-badge-local');
    if (badge) badge.style.display = 'none';

    Chat.addSysMsg(`${State.userName} stopped sharing`);
    PeerManager.send({ type: 'sys', text: `${State.userName} stopped sharing` });
    UI.toast('Screen share ended');
  }

  // ── Recording ─────────────────────────────────────────────
  function toggleRecord() {
    if (recording) { stopRecord(); return; }
    if (!localStream || localStream.getTracks().length === 0) {
      UI.toast('No stream to record');
      return;
    }
    try {
      const tracks = [];
      localStream?.getTracks().forEach(t => tracks.push(t));
      screenStream?.getTracks().forEach(t => tracks.push(t));
      const combined = new MediaStream(tracks);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      mediaRecorder = new MediaRecorder(combined, { mimeType });
      recordChunks  = [];
      mediaRecorder.ondataavailable = e => { if (e.data.size > 0) recordChunks.push(e.data); };
      mediaRecorder.onstop = saveRecording;
      mediaRecorder.start(1000);
      recording = true;

      const btn = document.getElementById('rec-btn');
      btn.innerHTML = '<div class="record-dot"></div>';
      btn.style.background = 'rgba(255,95,64,.15)';

      Chat.addSysMsg('Recording started');
      UI.toast('Recording... press ⏺ again to save');
    } catch (e) {
      UI.toast('Recording not supported in this browser');
    }
  }

  function stopRecord() {
    if (mediaRecorder) mediaRecorder.stop();
    recording = false;
    const btn = document.getElementById('rec-btn');
    btn.textContent = '⏺';
    btn.style.background = '';
    Chat.addSysMsg('Recording saved');
  }

  function saveRecording() {
    const blob = new Blob(recordChunks, { type: 'video/webm' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `cinesync-${State.roomCode}-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    UI.toast('Recording downloaded!');
  }

  // ── Cleanup ───────────────────────────────────────────────
  function stopAll() {
    localStream?.getTracks().forEach(t => t.stop());
    screenStream?.getTracks().forEach(t => t.stop());
    if (recording) stopRecord();
    localStream  = null;
    screenStream = null;
    sharing      = false;
    recording    = false;
    micOn        = true;
    camOn        = true;
  }

  function getLocalStream() { return localStream; }
  function isMicOn()        { return micOn; }
  function isCamOn()        { return camOn; }

  return {
    initLocal,
    toggleMic, toggleCam,
    toggleScreenShare, stopScreenShare,
    toggleRecord,
    stopAll,
    getLocalStream, isMicOn, isCamOn,
  };
})();
