// Recording a voice message, turned into plain WAV because every Android phone plays that,
// whatever the recording browser produced (iPhone's MP4 audio isn't playable everywhere).

export const MAX_SECONDS = 30;

export function canRecord() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

// Resolves once recording has begun. stop() resolves to a WAV blob.
export async function startRecording() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    const error = new Error(e.name === "NotFoundError" ? "mic_missing" : "mic_blocked");
    throw error;
  }
  const recorder = new MediaRecorder(stream);
  const parts = [];
  recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const finished = new Promise((resolve) => { recorder.onstop = resolve; });
  recorder.start();
  const meter = listenTo(stream);
  return {
    peaks: meter.peaks,
    async stop() {
      if (recorder.state !== "inactive") recorder.stop();
      await finished;
      meter.stop();
      stream.getTracks().forEach((t) => t.stop());
      const recorded = new Blob(parts, { type: recorder.mimeType || "audio/mp4" });
      return toWav(recorded).catch(() => recorded);
    },
    cancel() {
      meter.stop();
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}

// Loudness from 0 to 1, noted eleven times a second, for the picture of the voice. The
// recording doesn't depend on it.
function listenTo(stream) {
  const peaks = [];
  try {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const ear = context.createAnalyser();
    ear.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(ear);
    const samples = new Uint8Array(ear.fftSize);
    const timer = setInterval(() => {
      ear.getByteTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += ((v - 128) / 128) ** 2;
      peaks.push(Math.min(1, Math.sqrt(sum / samples.length) * 4.5));
    }, 90);
    return { peaks, stop() { clearInterval(timer); context.close().catch(() => {}); } };
  } catch {
    return { peaks, stop() {} };
  }
}

// 16 kHz mono, peak-normalised so quiet speech is still clear: 30 s is about 1 MB.
async function toWav(blob) {
  const Context = window.AudioContext || window.webkitAudioContext;
  const live = new Context();
  const decoded = await live.decodeAudioData(await blob.arrayBuffer());
  live.close?.();
  const rate = 16_000;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const off = new Offline(1, Math.max(1, Math.ceil(Math.min(decoded.duration, MAX_SECONDS + 1) * rate)), rate);
  const source = off.createBufferSource();
  source.buffer = decoded;
  source.connect(off.destination);
  source.start();
  return encodeWav((await off.startRendering()).getChannelData(0), rate);
}

export function encodeWav(samples, rate) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0.001 ? 0.89 / peak : 1;
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, s) => { for (let i = 0; i < s.length; i++) out.setUint8(at + i, s.charCodeAt(i)); };
  text(0, "RIFF"); out.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  text(36, "data"); out.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s * gain)) * 32767, true));
  return new Blob([out.buffer], { type: "audio/wav" });
}
