import React, { useEffect, useState } from "react";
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
// GPU-parallel, 60fps, touch-lens distortion, hash-seeded frequencies + glow.
const ENGINE_HTML = `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no"/>
<style>html,body{margin:0;padding:0;background:#000;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}canvas{display:block}</style>
</head><body><canvas id="gl"></canvas><script>
let ACTIVATION_HASH = "__HASH__";
function hashToFloat(h){const s=String(h||"73b19513e1dab7ac").slice(0,8).padEnd(8,"0");return parseInt(s,16)/0xffffffff;}
let seed = hashToFloat(ACTIVATION_HASH);
const canvas=document.getElementById("gl");
const gl=canvas.getContext("webgl",{antialias:false,preserveDrawingBuffer:true})||canvas.getContext("experimental-webgl");
function resize(){canvas.width=window.innerWidth;canvas.height=window.innerHeight;gl.viewport(0,0,canvas.width,canvas.height);}
resize();window.addEventListener("resize",resize);
const vertexSrc="attribute vec2 position;void main(){gl_Position=vec4(position,0.0,1.0);}";
const fragmentSrc=\`precision mediump float;
uniform float u_time; uniform vec2 u_res; uniform float u_seed;
uniform vec2 u_touch; uniform float u_touchOn;
void main(){
  vec2 uv=gl_FragCoord.xy/u_res.xy;

  // 🫀 heartbeat — "lub-DUB" pattern, not a smooth sine (~69 BPM)
  float hb1 = pow(max(0.0, sin(u_time * 1.15)), 8.0);
  float hb2 = pow(max(0.0, sin(u_time * 1.15 + 0.35)), 14.0) * 0.55;
  float heartbeat = hb1 + hb2;

  // 🌬 breath — slow, slightly asymmetric inhale/exhale
  float breathPhase = sin(u_time * 0.22);
  float breath = 1.0 + breathPhase * 0.07 + sin(u_time * 0.131 + 1.3) * 0.015;

  vec2 p=(uv-0.5)*4.0*breath;
  float t=u_time*0.5;
  if(u_touchOn>0.5){
    vec2 tp=(u_touch-0.5)*4.0;
    vec2 d=p-tp;
    float r=length(d)+0.001;
    p+=(d/r)*0.6/(r+0.8);
  }
  float freq=3.0+u_seed*2.0;
  float v=sin(freq*p.x+t+u_seed*5.0)+cos(freq*p.y-t+u_seed*3.0)+sin(p.x*p.y*(4.0+u_seed*3.0));

  // 💠 micro-imperfection — breaks the sine's perfection so the loop disappears
  v += sin(p.x*3.1 + u_time*0.7)  * 0.04;
  v += cos(p.y*2.3 - u_time*0.41) * 0.03;
  v += sin((p.x+p.y)*1.7 + u_time*0.233) * 0.025;

  float c=clamp((v+3.0)/6.0,0.0,1.0);

  // heartbeat subtly modulates brightness — field breathes light
  c = c * (0.86 + heartbeat * 0.10);

  float g=c*(0.8+u_seed*0.4);
  float b=(0.85+u_seed*0.15) * (0.94 + heartbeat * 0.06);
  gl_FragColor=vec4(0.0,g,b,1.0);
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
const u_time=gl.getUniformLocation(program,"u_time");
const u_res=gl.getUniformLocation(program,"u_res");
const u_seed=gl.getUniformLocation(program,"u_seed");
const u_touch=gl.getUniformLocation(program,"u_touch");
const u_touchOn=gl.getUniformLocation(program,"u_touchOn");
let tx=0.5,ty=0.5,tOn=0;
function setTouch(x,y){tx=x/canvas.width;ty=1.0-(y/canvas.height);tOn=1;}
canvas.addEventListener("touchmove",e=>{const t=e.touches[0];if(t)setTouch(t.clientX,t.clientY);},{passive:true});
canvas.addEventListener("touchstart",e=>{const t=e.touches[0];if(t)setTouch(t.clientX,t.clientY);},{passive:true});
canvas.addEventListener("touchend",()=>{tOn=0;});
canvas.addEventListener("mousemove",e=>setTouch(e.clientX,e.clientY));
canvas.addEventListener("mouseleave",()=>{tOn=0;});
const start=performance.now();
function draw(){
  const time=(performance.now()-start)/1000;
  gl.uniform1f(u_time,time);
  gl.uniform2f(u_res,canvas.width,canvas.height);
  gl.uniform1f(u_seed,seed);
  gl.uniform2f(u_touch,tx,ty);
  gl.uniform1f(u_touchOn,tOn);
  gl.drawArrays(gl.TRIANGLES,0,6);
  requestAnimationFrame(draw);
}
draw();
window.LUMINA_ENGINE={setHash:(h)=>{ACTIVATION_HASH=h;seed=hashToFloat(h);}};
window.addEventListener("message",(e)=>{try{const d=typeof e.data==="string"?JSON.parse(e.data):e.data;if(d&&d.type==="setHash"&&d.hash){ACTIVATION_HASH=d.hash;seed=hashToFloat(d.hash);}}catch(_){}});
</script></body></html>`;

export default function SigilField() {
  const router = useRouter();
  const [hash, setHash] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem("activation_hash").then((h) => {
      setHash(h || "73b19513e1dab7ac");
    });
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
          originWhitelist={["*"]}
          source={{ html }}
          style={styles.webview}
          scrollEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          androidHardwareAccelerationDisabled={false}
          mixedContentMode="always"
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
          <Text style={styles.label}>
            ⊕ FIELD · gl · seed {hash.slice(0, 4)}
          </Text>
          <View style={{ width: 80 }} />
        </View>
        <View style={{ flex: 1 }} />
        <Text style={styles.hint} testID="sigil-hint">
          drag · the field bends toward you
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
