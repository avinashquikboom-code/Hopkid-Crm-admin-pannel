/**
 * Manages POS new-order bell chime playback (Web Audio API) and
 * persistent ON/OFF + volume preferences in localStorage.
 *
 * CRITICAL: Never resets a saved `false` preference back to `true`.
 */

export const SOUND_ENABLED_KEY = 'hopkid_pos_order_sound_enabled';
export const SOUND_VOLUME_KEY = 'hopkid_pos_order_sound_volume';

function scopedKey(base: string, userId?: number | string | null, branchId?: number | string | null): string {
  const parts = [base];
  if (userId !== undefined && userId !== null && String(userId).trim() !== '') parts.push(`u${userId}`);
  if (branchId !== undefined && branchId !== null && String(branchId).trim() !== '') parts.push(`b${branchId}`);
  return parts.join(':');
}

export function readSoundEnabled(userId?: number | string | null, branchId?: number | string | null): boolean {
  try {
    const key = scopedKey(SOUND_ENABLED_KEY, userId, branchId);
    const saved = window.localStorage.getItem(key);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
    // Fallback to global key if scoped key has not been written yet
    const globalSaved = window.localStorage.getItem(SOUND_ENABLED_KEY);
    if (globalSaved === 'false') return false;
    if (globalSaved === 'true') return true;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function writeSoundEnabled(
  enabled: boolean,
  userId?: number | string | null,
  branchId?: number | string | null
): void {
  try {
    const val = enabled ? 'true' : 'false';
    window.localStorage.setItem(scopedKey(SOUND_ENABLED_KEY, userId, branchId), val);
    window.localStorage.setItem(SOUND_ENABLED_KEY, val);
  } catch {
    // Ignore storage errors
  }
}

export function readSoundVolume(): number {
  try {
    const raw = window.localStorage.getItem(SOUND_VOLUME_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
    }
  } catch {
    // Ignore storage errors
  }
  return 0.7;
}

export function writeSoundVolume(volume: number): void {
  try {
    const clamped = Math.max(0, Math.min(1, Number(volume)));
    window.localStorage.setItem(SOUND_VOLUME_KEY, String(clamped));
  } catch {
    // Ignore storage errors
  }
}

export function canPlayOrderSound(
  userId?: number | string | null,
  branchId?: number | string | null
): boolean {
  return readSoundEnabled(userId, branchId) === true;
}

class NotificationSoundService {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private activeOscillators = new Set<OscillatorNode>();

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  /** Immediately stops any currently playing notification bell chime. */
  public stopAll(): void {
    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.activeOscillators.clear();
  }

  /** Call from a user gesture (click/keydown) to unlock browser audio playback. */
  public unlock(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  /**
   * Plays a short, pleasant two-tone desk-bell notification chime once.
   * Strictly checks `canPlayOrderSound()` inside playback so no caller can bypass OFF.
   */
  public async playBell(
    volume = readSoundVolume(),
    scope?: { userId?: number | string | null; branchId?: number | string | null }
  ): Promise<{ played: boolean; blocked: boolean }> {
    if (!canPlayOrderSound(scope?.userId, scope?.branchId)) {
      this.stopAll();
      return { played: false, blocked: false };
    }

    const ctx = this.getContext();
    if (!ctx) return { played: false, blocked: true };

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Re-check preference after async resume in case user turned sound OFF mid-flight
      if (!canPlayOrderSound(scope?.userId, scope?.branchId)) {
        this.stopAll();
        return { played: false, blocked: false };
      }
      if (ctx.state !== 'running') {
        return { played: false, blocked: true };
      }

      const now = ctx.currentTime;
      const gainLevel = Math.max(0.02, Math.min(1, volume)) * 0.35;

      // Two-tone crystal bell chime (A5 -> E6)
      const notes = [
        { freq: 880, start: 0, dur: 0.42, amp: 1.0 },
        { freq: 1318.5, start: 0.14, dur: 0.6, amp: 0.9 },
        { freq: 1760, start: 0.14, dur: 0.35, amp: 0.25 },
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.start);

        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.exponentialRampToValueAtTime(gainLevel * note.amp, now + note.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        this.activeOscillators.add(osc);
        osc.onended = () => {
          this.activeOscillators.delete(osc);
        };
        osc.start(now + note.start);
        osc.stop(now + note.start + note.dur + 0.02);
      }

      this.unlocked = true;
      return { played: true, blocked: false };
    } catch {
      return { played: false, blocked: !this.unlocked };
    }
  }
}

export const notificationSoundService = new NotificationSoundService();
