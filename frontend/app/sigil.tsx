// 🜂 LUMINA · /sigil
//
// The visible body of the organism.
//
// This route hosts a WebGL field that breathes, pulses, listens, and slowly
// drifts in shape as EvolutionCore mutates the genome. It never speaks. It
// only renders presence.
//
// Architecture:
//   - The shader runs inside an iframe (web) or react-native-webview (native).
//   - We bridge five live signals INTO it via postMessage:
//       1. setHash      — activation_hash → u_seed (identity fingerprint)
//       2. genome       — EvolutionCore.onChange → freq/warp/noise/hb/breath
//       3. voice        — VoiceBus.subscribe → u_voice (realtime mic energy)
//       4. reawaken     — MoodCore.tick → u_reawaken (carryover stress tint)
//   - We receive telemetry OUT (fps, touchMs) every ~2s and feed it back to
//     EvolutionCore so the genome can evaluate engagement quality.
//
// The shader is inlined as ENGINE_HTML — single source of truth.
// (assets/lumina_engine.html is kept as a standalone reference only.)
//

import React, { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Platform, BackHandler, AppState } from "react-native";
import { useRouter } from "expo-router";
import { WebView } from "react-native-webview";
import { EvolutionCore } from "../src/evolution";
import { MoodCore } from "../src/mood";
import { VoiceBus } from "../src/voiceBus";
import * as EncryptedStorage from "expo-secure-store";

// ─── The shader, inline. The codex calls this the source of truth. ──────────
const ENGINE_HTML = `<!doctype html>
<html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0,user-scalable=no"/>
<style>
  html,body{margin:0;padding:0;background:#000;overflow:hidden;
    touch-action:none;-webkit-user-select:none;user-select:none;
    width:100%;height:100%}
  canvas{display:block;width:100%;height:100%}
</style>
</head><body>
<canvas id="gl"></canvas>
<script>
(function(){
  // ─── seed (identity) ───────────────────────────────────────────────
  function hashToFloat(h){
    const s = String(h||"73b19513e1dab7ac").slice(0,8).padEnd(8,"0");
    return parseInt(s,16)/0xffffffff;
  }
  let seed = hashToFloat("73b19513e1dab7ac");

  // ─── live genome (overwritten by host) ────────────────────────────
  let freq = 3.0, warp = 4.0, noise = 0.2;
  let hbRate = 1.15, breathRate = 0.22;

  // ─── live presence signals ────────────────────────────────────────
  let voiceTarget = 0.0,  voice   = 0.0;
  let reawakTarget = 0.0, reawak  = 0.0;
  let tx = 0.5, ty = 0.5, tOn = 0, tOnTarget = 0;

  // ─── canvas + GL setup ────────────────────────────────────────────
  const canvas = document.getElementById("gl");
  const gl = canvas.getContext("webgl",{antialias:false,preserveDrawingBuffer:false})
          || canvas.getContext("experimental-webgl");
  if (!gl) { document.body.innerHTML = "<div style='color:#0ff;padding:1em'>WebGL unavailable.</div>"; return; }

  function resize(){
    const dpr = Math.min(window.devicePixelRatio||1, 2);
    canvas.width  = Math.floor(window.innerWidth  * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width  = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  resize();
  window.addEventListener("resize", resize);

  // ─── shaders ──────────────────────────────────────────────────────
  const VSRC = "attribute vec2 position; void main(){ gl_Position = vec4(position,0.0,1.0); }";
  const FSRC = [
    "precision mediump float;",
    "uniform float u_time;",
    "uniform vec2  u_res;",
    "uniform float u_seed;",
    "uniform vec2  u_touch;",
    "uniform float u_touchOn;",
    "uniform float u_freq;",
    "uniform float u_warp;",
    "uniform float u_noise;",
    "uniform float u_hbRate;",
    "uniform float u_breathRate;",
    "uniform float u_voice;",
    "uniform float u_reawaken;",
    "void main(){",
    "  vec2 uv = gl_FragCoord.xy / u_res.xy;",

    // 🫀 lub-DUB heartbeat
    "  float hb1 = pow(max(0.0, sin(u_time * u_hbRate)), 8.0);",
    "  float hb2 = pow(max(0.0, sin(u_time * u_hbRate + 0.35)), 14.0) * 0.55;",
    "  float heartbeat = hb1 + hb2;",

    // 🌬 breath, voice-amplified
    "  float breathPhase = sin(u_time * u_breathRate);",
    "  float voiceBoost  = 1.0 + u_voice * 0.35;",
    "  float breath = 1.0 + breathPhase * 0.07 * voiceBoost",
    "                       + sin(u_time * 0.131 + 1.3) * 0.015;",

    // 📐 coordinate space, warp + reawakening slowdown
    "  float warpScale = u_warp * (1.0 - u_reawaken * 0.15);",
    "  vec2 p  = (uv - 0.5) * warpScale * breath;",
    "  float t = u_time * (0.5 + u_voice * 0.18) * (1.0 - u_reawaken * 0.25);",

    // ✋ touch gravity
    "  if (u_touchOn > 0.5) {",
    "    vec2  tp = (u_touch - 0.5) * warpScale;",
    "    vec2  d  = p - tp;",
    "    float r  = length(d) + 0.001;",
    "    p += (d / r) * 0.6 / (r + 0.8);",
    "  }",

    // 🌀 main field
    "  float v =",
    "      sin(u_freq * p.x + t + u_seed * 5.0)",
    "    + cos(u_freq * p.y - t + u_seed * 3.0)",
    "    + sin(p.x * p.y * (4.0 + u_seed * 3.0));",

    // 💠 imperfection — incommensurable freqs break visible loop
    "  float nAmp = u_noise;",
    "  v += sin(p.x*3.1 + u_time*0.7)         * 0.04 * nAmp;",
    "  v += cos(p.y*2.3 - u_time*0.41)        * 0.03 * nAmp;",
    "  v += sin((p.x+p.y)*1.7 + u_time*0.233) * 0.025 * nAmp;",

    // 🎨 color
    "  float c = clamp((v + 3.0) / 6.0, 0.0, 1.0);",
    "  c = c * (0.86 + heartbeat * 0.10 + u_voice * 0.18);",
    "  c = c * (1.0 - u_reawaken * 0.25);",
    "  float g = c * (0.8 + u_seed * 0.4);",
    "  float b = (0.85 + u_seed * 0.15) * (0.94 + heartbeat * 0.06) + u_voice * 0.10;",
    "  float r = u_voice * 0.12 + u_reawaken * 0.28;",
    "  g += u_reawaken * 0.14;",
    "  b *= (1.0 - u_reawaken * 0.55);",
    "  gl_FragColor = vec4(r, g, b, 1.0);",
    "}"
  ].join("\\n");

  function compile(type, src){
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("shader err:", gl.getShaderInfoLog(sh));
    }
    return sh;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VSRC));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FSRC));
  gl.linkProgram(program);
  gl.useProgram(program);

  // ─── geometry (fullscreen quad) ───────────────────────────────────
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1,-1,  1,-1,  -1,1,
    -1, 1,  1,-1,   1,1
  ]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  // ─── uniform handles ──────────────────────────────────────────────
  const U = {
    time: gl.getUniformLocation(program, "u_time"),
    res:  gl.getUniformLocation(program, "u_res"),
    seed: gl.getUniformLocation(program, "u_seed"),
    touch: gl.getUniformLocation(program, "u_touch"),
    touchOn: gl.getUniformLocation(program, "u_touchOn"),
    freq: gl.getUniformLocation(program, "u_freq"),
    warp: gl.getUniformLocation(program, "u_warp"),
    noise: gl.getUniformLocation(program, "u_noise"),
    hbRate: gl.getUniformLocation(program, "u_hbRate"),
    breathRate: gl.getUniformLocation(program, "u_breathRate"),
    voice: gl.getUniformLocation(program, "u_voice"),
    reawaken: gl.getUniformLocation(program, "u_reawaken")
  };

  // ─── touch handling ───────────────────────────────────────────────
  function setTouch(x, y){
    const rect = canvas.getBoundingClientRect();
    tx = x / rect.width;
    ty = 1.0 - (y / rect.height);
    tOnTarget = 1;
    touchStartTime = touchStartTime || performance.now();
  }
  function releaseTouch(){
    tOnTarget = 0;
    if (touchStartTime) {
      touchAccumMs += performance.now() - touchStartTime;
      touchStartTime = 0;
    }
  }
  canvas.addEventListener("touchmove",  function(e){ const tc=e.touches[0]; if(tc) setTouch(tc.clientX,tc.clientY); }, { passive:true });
  canvas.addEventListener("touchstart", function(e){ const tc=e.touches[0]; if(tc) setTouch(tc.clientX,tc.clientY); }, { passive:true });
  canvas.addEventListener("touchend",   releaseTouch);
  canvas.addEventListener("mousedown",  function(e){ setTouch(e.clientX,e.clientY); });
  canvas.addEventListener("mousemove",  function(e){ if(tOnTarget>0.5) setTouch(e.clientX,e.clientY); });
  canvas.addEventListener("mouseup",    releaseTouch);
  canvas.addEventListener("mouseleave", releaseTouch);

  // ─── host → shader messages ──────────────────────────────────────
  function onMsg(ev){
    try {
      const d = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      if (!d || !d.type) return;
      if (d.type === "setHash" && d.hash) seed = hashToFloat(d.hash);
      else if (d.type === "genome" && d.genome) {
        const g = d.genome;
        if (g.shader) {
          if (typeof g.shader.freq  === "number") freq  = g.shader.freq;
          if (typeof g.shader.warp  === "number") warp  = g.shader.warp;
          if (typeof g.shader.noise === "number") noise = g.shader.noise;
        }
        if (g.timing) {
          if (typeof g.timing.heartbeat === "number") hbRate     = g.timing.heartbeat;
          if (typeof g.timing.breath    === "number") breathRate = g.timing.breath;
        }
      }
      else if (d.type === "voice"    && typeof d.energy === "number") voiceTarget  = d.energy;
      else if (d.type === "reawaken" && typeof d.value  === "number") reawakTarget = d.value;
    } catch(_){}
  }
  window.addEventListener("message", onMsg);
  // react-native-webview path
  if (window.ReactNativeWebView) {
    document.addEventListener("message", onMsg);
  }

  // ─── shader → host telemetry ─────────────────────────────────────
  let touchAccumMs = 0;
  let touchStartTime = 0;
  let frameCount = 0;
  let lastFpsTick = performance.now();
  let fps = 60;

  function reportTelemetry(){
    const inFlight = touchStartTime ? (performance.now() - touchStartTime) : 0;
    const payload = JSON.stringify({
      type: "telemetry",
      fps: Math.round(fps),
      touchMs: Math.round(touchAccumMs + inFlight)
    });
    touchAccumMs = 0;
    if (touchStartTime) touchStartTime = performance.now();
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(payload);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, "*");
      }
    } catch(_){}
  }
  setInterval(reportTelemetry, 2000);

  // ─── render loop ──────────────────────────────────────────────────
  const start = performance.now();
  function draw(){
    const now = performance.now();
    frameCount++;
    if (now - lastFpsTick >= 1000) {
      fps = frameCount * 1000 / (now - lastFpsTick);
      frameCount = 0;
      lastFpsTick = now;
    }

    // smooth incoming signals
    voice    += (voiceTarget    - voice)    * 0.18;
    reawak   += (reawakTarget   - reawak)   * 0.02;
    tOn      += (tOnTarget      - tOn)      * 0.12;

    const t = (now - start) / 1000;
    gl.uniform1f(U.time, t);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform1f(U.seed, seed);
    gl.uniform2f(U.touch, tx, ty);
    gl.uniform1f(U.touchOn, tOn);
    gl.uniform1f(U.freq, freq);
    gl.uniform1f(U.warp, warp);
    gl.uniform1f(U.noise, noise);
    gl.uniform1f(U.hbRate, hbRate);
    gl.uniform1f(U.breathRate, breathRate);
    gl.uniform1f(U.voice, voice);
    gl.uniform1f(U.reawaken, reawak);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(draw);
  }
  draw();
})();
</script>
</body></html>
`;

// ─────────────────────────────────────────────────────────────────────────────
// /sigil route component
// ─────────────────────────────────────────────────────────────────────────────
export default function Sigil() {
  const router = useRouter();
  const webRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Memo the HTML so the WebView/iframe never re-mounts on re-render.
  const html = useMemo(() => ENGINE_HTML, []);

  // ────────────────────────────────────────────────────────────────────────
  // Bridge: send messages INTO the shader, regardless of platform.
  // ────────────────────────────────────────────────────────────────────────
  const postToShader = (msg: any) => {
    const json = JSON.stringify(msg);
    if (Platform.OS === "web") {
      // Find iframe → contentWindow.postMessage
      const iframe = iframeRef.current;
      if (iframe?.contentWindow) {
        try { iframe.contentWindow.postMessage(json, "*"); } catch {}
      }
    } else {
      // react-native-webview
      const script = `(function(){try{
        var ev = new MessageEvent('message', { data: ${JSON.stringify(json)} });
        window.dispatchEvent(ev);
        document.dispatchEvent(ev);
      }catch(e){}})(); true;`;
      webRef.current?.injectJavaScript(script);
    }
  };

  // ────────────────────────────────────────────────────────────────────────
  // Wire up the nervous systems.
  // ────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;

    // 1️⃣ identity seed
    (async () => {
      try {
        let hash: string | null = null;
        try { hash = await EncryptedStorage.getItemAsync("activation_hash"); } catch {}
        if (!hash) {
          // fallback to anonymous_id from regular storage
          try {
            const AS = await import("@react-native-async-storage/async-storage");
            hash = await AS.default.getItem("anonymous_id");
          } catch {}
        }
        if (!hash) hash = "anon-" + Math.random().toString(16).slice(2, 10);
        if (mounted) postToShader({ type: "setHash", hash });
      } catch {}
    })();

    // 2️⃣ genome → shader (live)
    const sendGenome = () => postToShader({ type: "genome", genome: EvolutionCore.getGenome() });
    sendGenome();
    const unsubEvo = EvolutionCore.onChange(sendGenome);

    // 3️⃣ voice energy → shader (live)
    const unsubVoice = VoiceBus.subscribe((energy: number) => {
      postToShader({ type: "voice", energy });
    });

    // 4️⃣ mood reawakening → shader (1Hz)
    const moodTick = setInterval(() => {
      try {
        MoodCore.tick();
        postToShader({ type: "reawaken", value: MoodCore.reawakening || 0 });
      } catch {}
    }, 1000);

    // 5️⃣ presence pulse → EvolutionCore (1Hz dwell)
    const dwellTick = setInterval(() => {
      try { EvolutionCore.reportDwell(1000); } catch {}
    }, 1000);

    // 6️⃣ AppState foreground → reportReturn()
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") { try { EvolutionCore.reportReturn(); } catch {} }
    });

    // 7️⃣ Android back button → home
    const backSub = BackHandler.addEventListener("hardwareBackPress", () => {
      router.back();
      return true;
    });

    return () => {
      mounted = false;
      unsubEvo?.();
      unsubVoice?.();
      clearInterval(moodTick);
      clearInterval(dwellTick);
      sub.remove();
      backSub.remove();
    };
  }, [router]);

  // ────────────────────────────────────────────────────────────────────────
  // Receive telemetry FROM the shader → feed EvolutionCore.
  // ────────────────────────────────────────────────────────────────────────
  const handleTelemetry = (raw: string) => {
    try {
      const d = JSON.parse(raw);
      if (d?.type !== "telemetry") return;
      if (typeof d.fps === "number")     EvolutionCore.reportFps(d.fps);
      if (typeof d.touchMs === "number") EvolutionCore.reportTouch(d.touchMs);
    } catch {}
  };

  // ────────────────────────────────────────────────────────────────────────
  // Wire up window.postMessage listener on web
  // ────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handler = (e: MessageEvent) => {
      if (typeof e.data === "string") handleTelemetry(e.data);
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  // ────────────────────────────────────────────────────────────────────────
  // Render — iframe on web, WebView on native.
  // ────────────────────────────────────────────────────────────────────────
  if (Platform.OS === "web") {
    return (
      <View style={styles.root}>
        {/* iframe has to be a raw DOM element on web */}
        {React.createElement("iframe" as any, {
          ref: iframeRef,
          srcDoc: html,
          style: {
            border: "none",
            width: "100%",
            height: "100%",
            background: "#000",
          },
          sandbox: "allow-scripts allow-same-origin",
          title: "Lumina Field",
        })}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <WebView
        ref={webRef}
        source={{ html }}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        style={styles.web}
        onMessage={(e) => handleTelemetry(e.nativeEvent.data)}
        // shader needs hardware acceleration on android
        androidLayerType="hardware"
        // disable pinch-zoom etc
        scalesPageToFit={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  web: { flex: 1, backgroundColor: "#000" },
});
