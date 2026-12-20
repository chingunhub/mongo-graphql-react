// Executes inside Chromium only, never calls a real media device.
(() => {
  const tracks = [];
  const device = { slow: false, tracks };
  Object.assign(window, { device });
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      getUserMedia: async () => {
        const track = {
          enabled: true,
          stopped: false,
          stop() {
            this.stopped = true;
          },
        };
        tracks.push(track);
        if (device.slow) await new Promise((resolve) => setTimeout(resolve, 650));
        return { getTracks: () => [track], getAudioTracks: () => [track] };
      },
    },
  });
  Object.assign(window, {
    RTCPeerConnection: class {
      iceGatheringState = 'complete';
      localDescription = { sdp: 'simulated' };
      channel = { onmessage: (_ev) => {} };
      addTrack() {}
      close() {}
      createDataChannel() {
        return this.channel;
      }
      async createOffer() {}
      async setLocalDescription() {}
      async setRemoteDescription() {
        this.channel.onmessage({ data: JSON.stringify({ type: 'session.started' }) });
      }
    },
  });
})();
