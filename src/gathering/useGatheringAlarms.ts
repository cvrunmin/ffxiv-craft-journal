import { useCallback, useEffect, useState } from "react";

import { findDueAlarms, type AlarmEntry, type DueAlarm } from "./alarm.ts";

export interface ActiveGatheringAlarm extends DueAlarm {
  readonly createdAt: number;
}

/** Keep a fired reminder visible for a couple of minutes. */
const ALARM_VISIBLE_MS = 120_000;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let audioContext: AudioContext | undefined;

/**
 * Survives route remounts (search → list) so the same window does not ring
 * again when the user switches sub-tabs.
 */
const firedAlarmKeys = new Set<string>();

/**
 * Browsers start an AudioContext suspended until a user gesture. Call this from
 * an add/toggle/test button so a later alarm can actually make a sound.
 */
export function unlockAlarmAudio(): void {
  if (typeof window === "undefined") return;
  const AudioCtor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (AudioCtor === undefined) return;
  try {
    audioContext ??= new AudioCtor();
    void audioContext.resume();
  } catch {
    // Audio is optional; the banner still shows.
  }
}

export function playAlarmSound(): void {
  const context = audioContext;
  if (context === undefined || context.state !== "running") return;
  const start = context.currentTime;
  for (const offset of [0, 0.22]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.12, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.2);
  }
}

export function useGatheringAlarms(
  entries: readonly AlarmEntry[],
  nowMs: number,
): {
  readonly alarms: readonly ActiveGatheringAlarm[];
  readonly dismiss: (key: string) => void;
} {
  const [active, setActive] = useState<ActiveGatheringAlarm[]>([]);

  // The first interaction anywhere on the gathering page unlocks audio, so a
  // later reminder is not silently muted by the browser's autoplay policy.
  useEffect(() => {
    const unlock = () => unlockAlarmAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (entries.length === 0) return;
    const due = findDueAlarms(entries, nowMs, firedAlarmKeys);
    if (due.length === 0) return;
    for (const alarm of due) firedAlarmKeys.add(alarm.key);
    setActive((current) => [
      ...current,
      ...due.map((alarm) => ({ ...alarm, createdAt: nowMs })),
    ]);
    playAlarmSound();
  }, [entries, nowMs]);

  const dismiss = useCallback((key: string) => {
    setActive((current) => current.filter((alarm) => alarm.key !== key));
  }, []);

  return {
    alarms: active.filter((alarm) => nowMs - alarm.createdAt < ALARM_VISIBLE_MS),
    dismiss,
  };
}
