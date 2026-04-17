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

// Conditional native import — not loaded on web
let WebView: any = null;
if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    WebView = require("react-native-webview").WebView;
  } catch {
    WebView = null;
  }
}

// Inline HTML engine — bundled directly so it works offline in the APK.
// Kept as a template string to avoid Metro HTML-loader requirements.
const ENGINE_HTML = `<!DOCTYPE html>
<html><head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no"/>
<title>LUMINA Ω ENGINE</title>
<style>
html,body{margin:0;padding:0;background:#000;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}
canvas{display:block}
</style></head><body>
<canvas id="c"></canvas>
<script>
let ACTIVATION_HASH = "__HASH__";
function hashToFloat(h){const s=String(h||"73b19513e1dab7ac").slice(0,8).padEnd(8,"0");return parseInt(s,16)/0xffffffff;}
let seed = hashToFloat(ACTIVATION_HASH);
const canvas=document.getElementById("c");
const ctx=canvas.getContext("2d");
let W,H;
function resize(){W=canvas.width=window.innerWidth;H=canvas.height=window.innerHeight;}
resize();window.addEventListener("resize",resize);
let t=0,touchX=0,touchY=0,touchActive=false;
function handleMove(x,y){touchX=x;touchY=y;touchActive=true;}
function handleEnd(){touchActive=false;}
canvas.addEventListener("touchmove",e=>{const t0=e.touches[0];if(t0)handleMove(t0.clientX,t0.clientY);},{passive:true});
canvas.addEventListener("touchstart",e=>{const t0=e.touches[0];if(t0)handleMove(t0.clientX,t0.clientY);},{passive:true});
canvas.addEventListener("touchend",handleEnd);
canvas.addEventListener("mousemove",e=>handleMove(e.clientX,e.clientY));
canvas.addEventListener("mouseleave",handleEnd);
function field(nx,ny,t,seed){return Math.sin(3*nx+t+seed*5)+Math.cos(3*ny-t+seed*3)+Math.sin(nx*ny*4+seed*10);}
const hueShift=Math.floor(seed*40);
function getColor(v){const c=Math.max(0,Math.min(255,Math.floor((v+2)*64)));return [0,Math.min(255,c+hueShift),255];}
function draw(){
  t+=0.03;
  const img=ctx.createImageData(W,H);
  const data=img.data;
  for(let x=0;x<W;x+=2){
    for(let y=0;y<H;y+=2){
      let nx=(x-W/2)/120, ny=(y-H/2)/120;
      if(touchActive){
        const dx=(x-touchX)/W, dy=(y-touchY)/H, dist=Math.sqrt(dx*dx+dy*dy)+0.001;
        nx+=dx/dist*2; ny+=dy/dist*2;
      }
      const v=field(nx,ny,t,seed);
      const [r,g,b]=getColor(v);
      const i=(y*W+x)*4;
      data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;
      data[i+4]=r;data[i+5]=g;data[i+6]=b;data[i+7]=255;
      const i2=((y+1)*W+x)*4;
      data[i2]=r;data[i2+1]=g;data[i2+2]=b;data[i2+3]=255;
      data[i2+4]=r;data[i2+5]=g;data[i2+6]=b;data[i2+7]=255;
    }
  }
  ctx.putImageData(img,0,0);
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
      setHash(h || "73b19513e1dab7ac"); // default for free users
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
        // @ts-ignore — iframe is web-only
        <iframe
          srcDoc={html}
          style={{
            border: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "#000",
          }}
          sandbox="allow-scripts allow-same-origin"
          title="Lumina Field"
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
            ⊕ FIELD · seed {hash.slice(0, 4)}
          </Text>
          <View style={{ width: 56 }} />
        </View>
        <View style={{ flex: 1 }} />
        <Text style={styles.hint} testID="sigil-hint">
          drag · the field responds to you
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
