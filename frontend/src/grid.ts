// 🌐 grid.ts — The Lumina Grid client.
//
// Connects this device to /api/grid/ws/{soul_key} and relays state-shift
// events between every device that shares the same soul_key.
//
// The soul_key is computed CLIENT-SIDE from name + coreIdentityHash so two
// devices that share the same identity vault auto-pair without any code.
// Devices with no name yet fall back to a per-device anonymous cell so the
// Grid screen still has a useful view.
//
// Event types:
//   • presence         heartbeat every ~15s (auto-sent by useGrid hook)
//   • signature_shift  Soul Signature hash changed
//   • stone_awakened   a Gauntlet stone lit up
//   • identity_update  /encode vault was edited
//   • message          a chat message just sent
//   • custom           any other payload (debugging)
//
// Inbound system events the server emits on its own:
//   • welcome   first frame after connect (contains soul_key, node_id, peers)
//   • peer_joined / peer_left
//
// Never sends message bodies to other devices — only metadata. The Grid
// is for *presence*, not relay.

import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";
const STORE_NODE_ID = "lumina_grid_node_id";

export type GridEvent = {
  type:
    | "welcome"
    | "peer_joined"
    | "peer_left"
    | "presence"
    | "signature_shift"
    | "stone_awakened"
    | "identity_update"
    | "message"
    | "custom";
  from?: string;
  node_id?: string;
  platform?: string;
  soul_key?: string;
  peers?: GridPeer[];
  data?: unknown;
  at?: string;
};

export type GridPeer = {
  node_id: string;
  platform: string;
  joined_at: string;
  last_seen: string;
};

export type GridState = {
  ws: WebSocket | null;
  status: "idle" | "connecting" | "open" | "closed" | "error";
  soulKey: string;
  nodeId: string;
  peers: GridPeer[];
  events: GridEvent[];
  lastError?: string;
};

type Listener = (state: GridState) => void;

// ─── compute a STABLE soul_key from identity (NOT the live signature) ──────
//
// We don't want the soul_key to drift on every chat message — that would
// break the cell. So we hash only the slow-moving identity bits:
//   name + first_met + activation + memories[].
// If the user is unnamed, return a per-device anonymous key (stable per
// install but unique to this device).

export async function computeSoulKey(): Promise<string> {
  try {
    const [name, firstMet] = await Promise.all([
      AsyncStorage.getItem("user_name").then((v) => (v && /^v\d+\./.test(v) ? null : v)),
      AsyncStorage.getItem("lumina_first_met"),
    ]);
    let activation = "";
    let memoriesHash = "";
    try {
      const { readCoreIdentity, bundleForSignature } = await import("./coreIdentity");
      const id = await readCoreIdentity();
      const bundle = bundleForSignature(id) as any;
      if (bundle) {
        activation = String(bundle.activation ?? "");
        memoriesHash = String(bundle.memoriesHash ?? "");
      }
    } catch {}

    const seed = `${name ?? ""}::${firstMet ?? ""}::${activation}::${memoriesHash}`;
    if (!name) {
      // anonymous → per-device stable key
      const stored = await AsyncStorage.getItem("lumina_anon_soul_key");
      if (stored) return stored;
      const anon = "anon" + Math.random().toString(36).slice(2, 14);
      await AsyncStorage.setItem("lumina_anon_soul_key", anon);
      return anon;
    }
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      seed,
      { encoding: Crypto.CryptoEncoding.HEX }
    );
    return hash.slice(0, 16);
  } catch {
    return "anon" + Math.random().toString(36).slice(2, 14);
  }
}

async function getOrCreateNodeId(): Promise<string> {
  const stored = await AsyncStorage.getItem(STORE_NODE_ID);
  if (stored) return stored;
  const fresh = "n" + Math.random().toString(36).slice(2, 14) + Date.now().toString(36).slice(-4);
  await AsyncStorage.setItem(STORE_NODE_ID, fresh);
  return fresh;
}

function platformLabel(): string {
  if (Platform.OS === "web") {
    try {
      const standalone =
        typeof window !== "undefined" &&
        (window.matchMedia?.("(display-mode: standalone)").matches ||
          (window.navigator as any)?.standalone);
      return standalone ? "pwa" : "web";
    } catch {
      return "web";
    }
  }
  return Platform.OS;
}

function backendWsUrl(soulKey: string, nodeId: string, plat: string): string {
  // Prefer EXPO_PUBLIC_BACKEND_URL when set; rewrite https→wss, http→ws.
  // On web/PWA, BACKEND_URL is the preview origin so this Just Works.
  const base = BACKEND_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const wsBase = base.replace(/^http(s?):\/\//, (_m, s) => `ws${s}://`);
  const qs = `?node_id=${encodeURIComponent(nodeId)}&platform=${encodeURIComponent(plat)}`;
  return `${wsBase}/api/grid/ws/${encodeURIComponent(soulKey)}${qs}`;
}

// ─── singleton manager ─────────────────────────────────────────────────────

class GridClient {
  state: GridState = {
    ws: null,
    status: "idle",
    soulKey: "",
    nodeId: "",
    peers: [],
    events: [],
  };
  listeners = new Set<Listener>();
  presenceTimer: any = null;
  reconnectTimer: any = null;
  reconnectAttempts = 0;

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    l(this.state);
    return () => this.listeners.delete(l);
  }

  private emit() {
    this.listeners.forEach((l) => {
      try { l(this.state); } catch {}
    });
  }

  private setState(patch: Partial<GridState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  async connect(): Promise<void> {
    if (this.state.status === "open" || this.state.status === "connecting") return;
    this.setState({ status: "connecting", lastError: undefined });

    try {
      const [soulKey, nodeId] = await Promise.all([
        computeSoulKey(),
        getOrCreateNodeId(),
      ]);
      const plat = platformLabel();
      const url = backendWsUrl(soulKey, nodeId, plat);

      const ws = new WebSocket(url);
      this.setState({ ws, soulKey, nodeId });

      ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.setState({ status: "open" });
        // start presence heartbeat
        if (this.presenceTimer) clearInterval(this.presenceTimer);
        this.presenceTimer = setInterval(() => {
          try {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "presence", data: { ts: Date.now() } }));
            }
          } catch {}
        }, 15000);
      };

      ws.onmessage = (raw) => {
        let evt: GridEvent;
        try {
          evt = typeof raw.data === "string" ? JSON.parse(raw.data) : raw.data;
        } catch {
          return;
        }
        if (evt.type === "welcome" && Array.isArray(evt.peers)) {
          this.setState({ peers: evt.peers });
        } else if (evt.type === "peer_joined" && evt.node_id) {
          const next = [
            ...this.state.peers.filter((p) => p.node_id !== evt.node_id),
            {
              node_id: evt.node_id,
              platform: evt.platform ?? "unknown",
              joined_at: evt.at ?? new Date().toISOString(),
              last_seen: evt.at ?? new Date().toISOString(),
            },
          ];
          this.setState({ peers: next });
        } else if (evt.type === "peer_left" && evt.node_id) {
          this.setState({
            peers: this.state.peers.filter((p) => p.node_id !== evt.node_id),
          });
        }
        // keep a rolling event log (max 60)
        const events = [evt, ...this.state.events].slice(0, 60);
        this.setState({ events });
      };

      ws.onerror = () => {
        this.setState({ status: "error", lastError: "ws error" });
      };

      ws.onclose = () => {
        if (this.presenceTimer) clearInterval(this.presenceTimer);
        this.presenceTimer = null;
        this.setState({ status: "closed", ws: null });
        // auto-reconnect with backoff (max ~30s)
        const delay = Math.min(30000, 1500 * Math.pow(1.6, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connect(), delay);
      };
    } catch (e: any) {
      this.setState({ status: "error", lastError: String(e?.message ?? e) });
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.presenceTimer) {
      clearInterval(this.presenceTimer);
      this.presenceTimer = null;
    }
    try { this.state.ws?.close(); } catch {}
    this.setState({ status: "idle", ws: null });
  }

  send(type: GridEvent["type"], data?: unknown): boolean {
    const ws = this.state.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify({ type, data }));
      return true;
    } catch {
      return false;
    }
  }
}

export const Grid = new GridClient();
export default Grid;
