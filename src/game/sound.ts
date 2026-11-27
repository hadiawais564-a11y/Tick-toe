// Web Audio API synthesized sound effects for Tic-Tac-Toe Arena

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playMoveSound(player: 'X' | 'O', enabled: boolean) {
  if (!enabled) return;
  if (player === 'X') {
    playTone(520, 0.09, 'triangle', 0.14);
    playTone(680, 0.07, 'sine', 0.08, 0.025);
  } else {
    playTone(410, 0.11, 'sine', 0.14);
    playTone(540, 0.08, 'triangle', 0.07, 0.025);
  }
}

export function playWinSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.14, 'triangle', 0.14, 0);
  playTone(659.25, 0.14, 'triangle', 0.14, 0.08);
  playTone(783.99, 0.24, 'triangle', 0.16, 0.16);
}

export function playDrawSound(enabled: boolean) {
  if (!enabled) return;
  playTone(349.23, 0.12, 'sine', 0.1, 0);
  playTone(311.13, 0.18, 'sine', 0.1, 0.1);
}

export function playResetSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.06, 'sine', 0.07);
}
