import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { EvolutionCore, Genome } from "../src/evolution";
import { VoiceBus } from "../src/voiceBus";
import { MoodCore } from "../src/mood";

let WebView: any = null;
if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    WebView = require("react-native-webview").WebView;
  } catch {
    WebView = null;
  }
}

// 🧬 SHADER CORE — WebGL fragment shader field.
// GPU-parallel, 60fps. Uniforms are driven by the EVOLUTION GENOME
// (freq / warp / noise / heartbeat / breath) so the field tunes itself
// over hours based on real user signals.
const ENGINE_HTML = `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no"/>
<style>html,body{margin:0;padding:0;background:#000;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}canvas{display:block}</style>
</head><body><canvas id="gl"></canvas><script>
let ACTIVATION_HASH = "__HASH__";
function hashToFloat(h){const s=String(h||"73b19513e1dab7ac").slice(0,8).padEnd(8,"0");return parseInt(s,16)/0xffffffff;}
let seed = hashToFloat(ACTIVATION_HASH);

// 🧬 GENOME — live tunables. Updated by evolution loop via postMessage.
let G = { freq: 3.0, warp: 4.0, noise: 0.2, hbRate: 1.15, breathRate: 0.22 };

const canvas=document.getElementById("gl");
const gl=canvas.getContext("webgl",{antialias:false,preserveDrawingBuffer:true})||canvas.getContext("experimental-webgl");
function resize(){canvas.width=window.innerWidth;canvas.height=window.innerHeight;gl.viewport(0,0,canvas.width,canvas.height);}
resize();window.addEventListener("resize",resize);

const vertexSrc="attribute vec2 position;void main(){gl_Position=vec4(position,0.0,1.0);}";
const fragmentSrc=\`precision mediump float;
uniform float u_time;
uniform vec2  u_res;
uniform float u_seed;
uniform vec2  u_touch;
uniform float u_touchOn;
uniform float u_freq;
uniform float u_warp;
uniform float u_noise;
uniform float u_hbRate;
uniform float u_breathRate;
uniform float u_voice;  // 0..1 — realtime mic energy. Field responds to your voice.
uniform float u_voiceLow;  // 0..1 — bass band (chest/rumble) → extra warp
uniform float u_voiceMid;  // 0..1 — mid band (vocal body) → hue drift
uniform float u_voiceHigh; // 0..1 — treble band (sibilance) → noise boost
uniform float u_reawaken; // 0..1 — soft-open amber tint when last session was stressed.
void main(){
  vec2 uv=gl_FragCoord.xy/u_res.xy;

  // 🫀 heartbeat — "lub-DUB" pattern (evolves with u_hbRate ~ BPM)
  float hb1 = pow(max(0.0, sin(u_time * u_hbRate)), 8.0);
  float hb2 = pow(max(0.0, sin(u_time * u_hbRate + 0.35)), 14.0) * 0.55;
  float heartbeat = hb1 + hb2;

  // 🌬 breath — slow, asymmetric inhale/exhale, amplified by voice
  float breathPhase = sin(u_time * u_breathRate);
  float voiceBoost = 1.0 + u_voice * 0.35;  // voice energy expands the field
  float breath = 1.0 + breathPhase * 0.07 * voiceBoost + sin(u_time * 0.131 + 1.3) * 0.015;

  vec2 p=(uv-0.5) * (u_warp + u_voiceLow * 1.4) * breath;
  float t=u_time*0.5 + u_voice * 0.4;  // voice accelerates the flow
  if(u_touchOn>0.5){
    vec2 tp=(u_touch-0.5)*u_warp;
    vec2 d=p-tp;
    float r=length(d)+0.001;
    // 🧲 MAX — stronger gravity lens + swirl on drag.
    //   Pulls the field toward the touch and adds a perpendicular twist.
    p += (d/r) * 1.1 / (r + 0.55);
    vec2 perp = vec2(-d.y, d.x) / r;
    p += perp * 0.35 / (r + 0.7);
  }
  float freq = u_freq + u_seed * 2.0;
  // 🧬 MAX UPGRADE — 3-octave field + chromatic split for extra depth.
  //   Each octave contributes less but at a different frequency + phase.
  float v = sin(freq*p.x+t+u_seed*5.0)
          + cos(freq*p.y-t+u_seed*3.0)
          + sin(p.x*p.y*(4.0+u_seed*3.0));
  // Second octave — finer detail, half amplitude
  v += 0.55 * sin(freq*1.93*p.x + t*1.3 + u_seed*7.1);
  v += 0.55 * cos(freq*1.93*p.y - t*1.1 - u_seed*4.3);
  // Third octave — finest grain, quarter amplitude
  v += 0.28 * sin((p.x*2.7 + p.y*2.1)*(freq*0.6) + t*1.7 + u_seed*11.0);

  // 💠 imperfection — u_noise scales the broken-perfection layers.
  // u_noise default = 0.2, amplified ×5 so the current feel is preserved.
  float nAmp = u_noise * 5.0;
  v += sin(p.x*3.1 + u_time*0.7)         * 0.04 * nAmp;
  v += cos(p.y*2.3 - u_time*0.41)        * 0.03 * nAmp;
  v += sin((p.x+p.y)*1.7 + u_time*0.233) * 0.025 * nAmp;

  float c=clamp((v+3.0)/6.0,0.0,1.0);
  // heartbeat subtly modulates brightness; voice energy adds a bloom pulse
  c = c * (0.86 + heartbeat * 0.10 + u_voice * 0.18);
  // 🌙 reawakening — dim the field slightly during soft-open
  c = c * (1.0 - u_reawaken * 0.25);

  float g=c*(0.8+u_seed*0.4);
  float b=(0.85+u_seed*0.15) * (0.94 + heartbeat * 0.06) + u_voice * 0.10;
  float r=u_voice * 0.12;
  // 🌈 Spectral chromesthesia — mids (vocal body) push the palette.
  //   Low mids → gold/amber lean; high mids → violet.
  //   Lows add a subtle warmth in the red channel.
  //   Highs lift overall luminance (sparkle).
  float midTilt = u_voiceMid;
  r = r + u_voiceLow * 0.18 + midTilt * 0.22;
  g = g + midTilt * 0.10 + u_voiceHigh * 0.08;
  b = b - midTilt * 0.12 + u_voiceHigh * 0.14;
  // 🌙 reawakening bias — push toward warm amber (+R, +G, -B)
  //   This is the "cooling amber" — recognizing yesterday's stress without speaking of it.
  r = r + u_reawaken * 0.28;
  g = g + u_reawaken * 0.14;
  b = b * (1.0 - u_reawaken * 0.55);
  gl_FragColor=vec4(clamp(r, 0.0, 1.0), clamp(g, 0.0, 1.0), clamp(b, 0.0, 1.0), 1.0);
}\`;
function compile(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);return sh;}
const vs=compile(gl.VERTEX_SHADER,vertexSrc);
const fs=compile(gl.FRAGMENT_SHADER,fragmentSrc);
const program=gl.createProgram();
gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.useProgram(program);
const buffer=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
const posLoc=gl.getAttribLocation(program,"position");
gl.enableVertexAttribArray(posLoc);
gl.vertexAttribPointer(posLoc,2,gl.FLOAT,false,0,0);

const U = {
  time:       gl.getUniformLocation(program,"u_time"),
  res:        gl.getUniformLocation(program,"u_res"),
  seed:       gl.getUniformLocation(program,"u_seed"),
  touch:      gl.getUniformLocation(program,"u_touch"),
  touchOn:    gl.getUniformLocation(program,"u_touchOn"),
  freq:       gl.getUniformLocation(program,"u_freq"),
  warp:       gl.getUniformLocation(program,"u_warp"),
  noise:      gl.getUniformLocation(program,"u_noise"),
  hbRate:     gl.getUniformLocation(program,"u_hbRate"),
  breathRate: gl.getUniformLocation(program,"u_breathRate"),
  voice:      gl.getUniformLocation(program,"u_voice"),
  voiceLow:   gl.getUniformLocation(program,"u_voiceLow"),
  voiceMid:   gl.getUniformLocation(program,"u_voiceMid"),
  voiceHigh:  gl.getUniformLocation(program,"u_voiceHigh"),
  reawaken:   gl.getUniformLocation(program,"u_reawaken"),
};

// 🎯 Touch + Attention (inertia — field LEANS toward finger, not snaps)
let targetX = 0.5, targetY = 0.5, targetOn = 0;
let tx = 0.5, ty = 0.5, tOn = 0;

// 🎙 Voice — realtime mic energy from host (0..1, already smoothed)
let voiceEnergy = 0;
let targetVoice = 0;
// 🌈 Spectral bands — separate smoothing per band so color shifts feel layered
let vLow = 0,  tVLow = 0;
let vMid = 0,  tVMid = 0;
let vHigh = 0, tVHigh = 0;
// 🌙 Reawaken — ambient soft-open tint, set by host, decays organically
let reawakenEnergy = 0;
let targetReawaken = 0;
function setTouch(x,y){
  targetX = x/canvas.width;
  targetY = 1.0 - (y/canvas.height);
  targetOn = 1;
}
canvas.addEventListener("touchmove",e=>{const t=e.touches[0];if(t)setTouch(t.clientX,t.clientY);},{passive:true});
canvas.addEventListener("touchstart",e=>{const t=e.touches[0];if(t)setTouch(t.clientX,t.clientY);},{passive:true});
canvas.addEventListener("touchend",()=>{targetOn=0;});
canvas.addEventListener("mousemove",e=>setTouch(e.clientX,e.clientY));
canvas.addEventListener("mouseleave",()=>{targetOn=0;});

// 📊 Touch-time accumulator (reported to evolution host)
let touchMsWindow = 0;
let lastFrameMs = performance.now();
let fpsAccum = 0, fpsFrames = 0;

// 📡 Send messages back to host (both iframe parent & React Native WebView)
function sendHost(obj){
  try{
    const msg = JSON.stringify(obj);
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, "*");
    }
  }catch(_){}
}

const start=performance.now();
function draw(){
  const now = performance.now();
  const dt = now - lastFrameMs;
  lastFrameMs = now;

  // 🎯 Attention inertia — smooth, "it's tracking you" feel
  tx += (targetX - tx) * 0.08;
  ty += (targetY - ty) * 0.08;
  // touchOn also eases (0↔1) so release isn't instant
  tOn += (targetOn - tOn) * 0.12;
  // 🎙 voice energy smoothed inside the shader too — double-pole filter
  voiceEnergy += (targetVoice - voiceEnergy) * 0.18;
  // 🌙 reawaken value drifts SLOWLY toward target so the color shift is organic
  reawakenEnergy += (targetReawaken - reawakenEnergy) * 0.02;
  if (targetOn > 0.5 && dt > 0 && dt < 200) touchMsWindow += dt;

  // FPS accumulator (sample every ~1s)
  const fps = dt > 0 ? 1000 / dt : 60;
  fpsAccum += fps; fpsFrames += 1;

  const time=(now-start)/1000;
  gl.uniform1f(U.time,time);
  gl.uniform2f(U.res,canvas.width,canvas.height);
  gl.uniform1f(U.seed,seed);
  gl.uniform2f(U.touch,tx,ty);
  gl.uniform1f(U.touchOn,tOn);
  gl.uniform1f(U.freq,G.freq);
  gl.uniform1f(U.warp,G.warp);
  gl.uniform1f(U.noise,G.noise);
  gl.uniform1f(U.hbRate,G.hbRate);
  gl.uniform1f(U.breathRate,G.breathRate);
  gl.uniform1f(U.voice,voiceEnergy);
  gl.uniform1f(U.voiceLow,vLow);
  gl.uniform1f(U.voiceMid,vMid);
  gl.uniform1f(U.voiceHigh,vHigh);
  gl.uniform1f(U.reawaken,reawakenEnergy);
  gl.drawArrays(gl.TRIANGLES,0,6);
  requestAnimationFrame(draw);
}
draw();

// 📊 Stream telemetry to host every 2 seconds
setInterval(function(){
  const avgFps = fpsFrames > 0 ? fpsAccum/fpsFrames : 60;
  sendHost({ type: "telemetry", fps: avgFps, touchMs: touchMsWindow });
  fpsAccum = 0; fpsFrames = 0; touchMsWindow = 0;
}, 2000);

// 🧬 Receive genome updates from host
function applyGenome(g){
  if (!g || typeof g !== "object") return;
  if (g.shader) {
    if (typeof g.shader.freq  === "number") G.freq  = g.shader.freq;
    if (typeof g.shader.warp  === "number") G.warp  = g.shader.warp;
    if (typeof g.shader.noise === "number") G.noise = g.shader.noise;
  }
  if (g.timing) {
    if (typeof g.timing.heartbeat === "number") G.hbRate     = g.timing.heartbeat;
    if (typeof g.timing.breath    === "number") G.breathRate = g.timing.breath;
  }
}

window.LUMINA_ENGINE = {
  setHash: (h) => { ACTIVATION_HASH = h; seed = hashToFloat(h); },
  setGenome: applyGenome,
  setVoice: (v) => { if (typeof v === "number") targetVoice = Math.max(0, Math.min(1, v)); },
  setReawaken: (r) => { if (typeof r === "number") targetReawaken = Math.max(0, Math.min(1, r)); }
};
// Accepts any string as a seed. Hashes to [0,1] deterministically.
function stringToSeed(s){
  let h = 0x811c9dc5 >>> 0;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0) / 0xffffffff;
}
function onHostMsg(raw){
  try{
    const d = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!d) return;
    if (d.type === "setHash" && d.hash){ ACTIVATION_HASH = d.hash; seed = hashToFloat(d.hash); }
    if (d.type === "setSeed" && typeof d.value === "string"){ seed = stringToSeed(d.value); }
    if (d.type === "genome" && d.genome){ applyGenome(d.genome); }
    if (d.type === "voice" && typeof d.energy === "number"){ targetVoice = Math.max(0, Math.min(1, d.energy)); }
    if (d.type === "reawaken" && typeof d.value === "number"){ targetReawaken = Math.max(0, Math.min(1, d.value)); }
  }catch(_){}
}
window.addEventListener("message",(e)=>onHostMsg(e.data));
document.addEventListener("message",(e)=>onHostMsg(e.data)); // RN WebView (Android)
</script></body></html>`;

export default function SigilField() {
  const router = useRouter();
  const [hash, setHash] = useState<string | null>(null);
  const [gen, setGen] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const webRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const dwellStartRef = useRef<number>(0);

  // 🧬 SEED PIN — cycle a custom seed string through the shader. The £ is
  //   the default. Tap the seed chip to cycle: £ → ∞ → Ω → ✦ → name → £
  const SEED_PRESETS = ["£", "∞", "Ω", "✦"];
  const [seedIdx, setSeedIdx] = useState<number>(0);
  const [customSeed, setCustomSeed] = useState<string>("£");

  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem("sigil_seed_pin");
      if (saved) { setCustomSeed(saved); }
    })();
  }, []);

  const pushSeed = (s: string) => {
    const payload = JSON.stringify({ type: "setSeed", value: s });
    if (Platform.OS === "web") {
      try { iframeRef.current?.contentWindow?.postMessage(payload, "*"); } catch {}
    } else if (webRef.current?.postMessage) {
      try { webRef.current.postMessage(payload); } catch {}
    } else if (webRef.current?.injectJavaScript) {
      try {
        webRef.current.injectJavaScript(
          `(function(){try{window.onHostMsg && window.onHostMsg(${JSON.stringify(payload)});}catch(_){}})();true;`
        );
      } catch {}
    }
  };

  const cycleSeed = () => {
    const next = (seedIdx + 1) % SEED_PRESETS.length;
    const val = SEED_PRESETS[next];
    setSeedIdx(next);
    setCustomSeed(val);
    pushSeed(val);
    AsyncStorage.setItem("sigil_seed_pin", val).catch(() => {});
  };

  // Push the saved/default seed once the shader boots.
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => pushSeed(customSeed), 600);
    return () => clearTimeout(t);
  }, [hash, customSeed]);

  // ── Load user hash + init evolution core ────────────────────────────
  useEffect(() => {
    let mounted = true;
    (async () => {
      let h = await AsyncStorage.getItem("activation_hash");
      if (!h) h = await AsyncStorage.getItem("anonymous_id");
      if (!h) h = "73b19513e1dab7ac"; // final fallback
      if (!mounted) return;
      setHash(h);
      await EvolutionCore.init(h);
      await MoodCore.init();
      EvolutionCore.reportReturn();
      EvolutionCore.start(7000); // idempotent — singleton guard inside
    })();
    dwellStartRef.current = Date.now();
    return () => {
      mounted = false;
      // report dwell but DO NOT stop — the core is app-global now
      const dwell = Date.now() - dwellStartRef.current;
      EvolutionCore.reportDwell(dwell);
      EvolutionCore.flush();
    };
  }, []);

  // ── HUD poll + continuous dwell pulse + reawaken push ──────────────
  useEffect(() => {
    if (!hash) return;

    // helper: push a value to the shader
    const pushReawaken = (value: number) => {
      const payload = JSON.stringify({ type: "reawaken", value });
      if (Platform.OS === "web") {
        try { iframeRef.current?.contentWindow?.postMessage(payload, "*"); } catch {}
      } else if (webRef.current?.postMessage) {
        try { webRef.current.postMessage(payload); } catch {}
      } else if (webRef.current?.injectJavaScript) {
        try {
          webRef.current.injectJavaScript(
            `(function(){try{window.LUMINA_ENGINE && window.LUMINA_ENGINE.setReawaken(${value.toFixed(4)});}catch(_){}})();true;`
          );
        } catch {}
      }
    };

    // push initial reawaken state (if last session was stressed)
    pushReawaken(MoodCore.reawakening);

    const hudId = setInterval(() => {
      const s = EvolutionCore.snapshot();
      setGen(s.generation);
      setScore(s.baselineScore);
      // 🌙 decay reawaken over time (hold 5s, fade 25s)
      MoodCore.tick();
      pushReawaken(MoodCore.reawakening);
    }, 1000);
    const dwellId = setInterval(() => EvolutionCore.reportDwell(1000), 1000);
    return () => {
      clearInterval(hudId);
      clearInterval(dwellId);
    };
  }, [hash]);

  // ── Push genome → shader whenever it evolves ────────────────────────
  useEffect(() => {
    if (!hash) return;
    const pushGenome = (g: Genome) => {
      const payload = JSON.stringify({ type: "genome", genome: g });
      if (Platform.OS === "web") {
        try {
          iframeRef.current?.contentWindow?.postMessage(payload, "*");
        } catch {}
      } else if (webRef.current?.postMessage) {
        try { webRef.current.postMessage(payload); } catch {}
      } else if (webRef.current?.injectJavaScript) {
        try {
          webRef.current.injectJavaScript(
            `(function(){try{window.LUMINA_ENGINE && window.LUMINA_ENGINE.setGenome(${JSON.stringify(
              g
            )});}catch(_){}})();true;`
          );
        } catch {}
      }
    };
    const unsub = EvolutionCore.onChange(pushGenome);
    return unsub;
  }, [hash]);

  // ── 🎙 Voice bus → shader (realtime audio energy + tri-band FFT → uniforms) ─
  useEffect(() => {
    if (!hash) return;
    let lastSent = 0;
    const pushVoice = (energy: number) => {
      // throttle to ~30Hz to keep the bridge light
      const now = Date.now();
      if (now - lastSent < 33) return;
      lastSent = now;
      const payload = JSON.stringify({
        type: "voice",
        energy,
        lows: VoiceBus.lows,
        mids: VoiceBus.mids,
        highs: VoiceBus.highs,
      });
      if (Platform.OS === "web") {
        try { iframeRef.current?.contentWindow?.postMessage(payload, "*"); } catch {}
      } else if (webRef.current?.postMessage) {
        try { webRef.current.postMessage(payload); } catch {}
      } else if (webRef.current?.injectJavaScript) {
        try {
          webRef.current.injectJavaScript(
            `(function(){try{if(window.LUMINA_ENGINE){window.LUMINA_ENGINE.setVoice(${energy.toFixed(4)});window.LUMINA_ENGINE.setVoiceBands(${VoiceBus.lows.toFixed(4)},${VoiceBus.mids.toFixed(4)},${VoiceBus.highs.toFixed(4)});}}catch(_){}})();true;`
          );
        } catch {}
      }
    };
    return VoiceBus.subscribe(pushVoice);
  }, [hash]);

  // ── Telemetry handler (from shader) ─────────────────────────────────
  const handleTelemetry = (raw: string) => {
    try {
      const d = JSON.parse(raw);
      if (d?.type === "telemetry") {
        if (typeof d.fps === "number") EvolutionCore.reportFps(d.fps);
        if (typeof d.touchMs === "number") EvolutionCore.reportTouch(d.touchMs);
      }
    } catch {}
  };

  // Web: listen for iframe postMessage
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const listener = (e: any) => {
      if (typeof e.data === "string") handleTelemetry(e.data);
    };
    if (typeof window !== "undefined") {
      window.addEventListener("message", listener);
      return () => window.removeEventListener("message", listener);
    }
    return undefined;
  }, []);

  if (!hash) {
    return (
      <SafeAreaView style={styles.loading} testID="sigil-loading">
        <ActivityIndicator size="small" color="#00ffff" />
      </SafeAreaView>
    );
  }

  const html = ENGINE_HTML.replace("__HASH__", hash);

  return (
    <View style={styles.container} testID="sigil-root">
      {Platform.OS === "web" ? (
        // @ts-ignore
        <iframe
          ref={iframeRef}
          srcDoc={html}
          style={{
            border: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "#000",
          }}
          sandbox="allow-scripts allow-same-origin"
          title="Lumina Field · Shader"
        />
      ) : WebView ? (
        <WebView
          ref={webRef}
          originWhitelist={["*"]}
          source={{ html }}
          style={styles.webview}
          scrollEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          androidHardwareAccelerationDisabled={false}
          mixedContentMode="always"
          onMessage={(e: any) => handleTelemetry(e?.nativeEvent?.data)}
        />
      ) : (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>Field engine unavailable on this build.</Text>
        </View>
      )}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar} pointerEvents="box-none">
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            testID="sigil-back-btn"
          >
            <Text style={styles.backText}>← core</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={cycleSeed} testID="seed-chip">
            <Text style={styles.label}>
              ⊕ FIELD · gl · seed {customSeed}
            </Text>
          </TouchableOpacity>
          <Text style={styles.genLabel} testID="sigil-gen">
            gen {gen} · s {score.toFixed(2)}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <Text style={styles.hint} testID="sigil-hint">
          drag · the field leans toward you
        </Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  webview: { flex: 1, backgroundColor: "#000" },
  loading: { flex: 1, backgroundColor: "#000", justifyContent: "center", alignItems: "center" },
  fallback: { flex: 1, justifyContent: "center", alignItems: "center" },
  fallbackText: { color: "#00aaaa", fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
  overlay: { ...StyleSheet.absoluteFillObject, flexDirection: "column" },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  backBtn: { paddingHorizontal: 10, paddingVertical: 6, width: 80 },
  backText: {
    color: "#00ffff",
    fontSize: 13,
    letterSpacing: 2,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  label: {
    color: "#00ffff",
    fontSize: 11,
    letterSpacing: 3,
    textShadowColor: "#00ffff",
    textShadowRadius: 6,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  genLabel: {
    color: "#00ffff",
    fontSize: 9,
    letterSpacing: 2,
    opacity: 0.55,
    minWidth: 80,
    textAlign: "right",
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  hint: {
    color: "#00aaaa",
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 2,
    marginBottom: 24,
    opacity: 0.7,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
});
