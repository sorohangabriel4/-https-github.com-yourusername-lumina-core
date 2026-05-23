// 🜂 store.ts — Lumina's minimal cross-screen state.
//
// One Zustand store, only for state that's shared between screens or
// genuinely cross-cutting. Screen-local state (drafts, animations, modals)
// stays inside the components.
//
// Stored here:
//   • soulSig    — the live SHA-256 hash of the user's identity bundle
//   • name       — the user's known name (or null)
//   • sessionId  — the per-install session UUID
//   • voiceOn    — is Lumina speaking aloud right now?
//   • premium    — Deep Signal unlocked?
//   • lastShift  — ISO timestamp of the last "soul shifted" event
//
// IMPORTANT: this is a thin reflection of state that ALSO lives in
// AsyncStorage / SecureStore. Truth-of-record is still the encrypted vault.
// Writes here are advisory + UI-only; persistence happens in the existing
// save* functions in index.tsx.

import { create } from "zustand";

export type LuminaState = {
  soulSig: string;
  name: string | null;
  sessionId: string | null;
  voiceOn: boolean;
  premium: boolean;
  lastShift: string | null;

  setSoulSig: (sig: string) => void;
  setName: (name: string | null) => void;
  setSessionId: (id: string | null) => void;
  setVoiceOn: (on: boolean) => void;
  setPremium: (p: boolean) => void;
  markShift: () => void;
  reset: () => void;
};

export const useLuminaStore = create<LuminaState>((set) => ({
  soulSig: "",
  name: null,
  sessionId: null,
  voiceOn: true,
  premium: false,
  lastShift: null,

  setSoulSig: (sig) =>
    set((s) =>
      s.soulSig !== sig
        ? { soulSig: sig, lastShift: s.soulSig ? new Date().toISOString() : s.lastShift }
        : s
    ),
  setName: (name) => set({ name }),
  setSessionId: (id) => set({ sessionId: id }),
  setVoiceOn: (on) => set({ voiceOn: on }),
  setPremium: (p) => set({ premium: p }),
  markShift: () => set({ lastShift: new Date().toISOString() }),

  reset: () =>
    set({
      soulSig: "",
      name: null,
      voiceOn: true,
      premium: false,
      lastShift: null,
    }),
}));

// Selector helpers — keep components from over-subscribing
export const selectSoulSig = (s: LuminaState) => s.soulSig;
export const selectName = (s: LuminaState) => s.name;
export const selectVoice = (s: LuminaState) => s.voiceOn;
