// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        {/* 🩹 Polyfill for Safari/iOS/desktop web — @jamsch/expo-speech-recognition's
            web shim accesses many Web Speech API globals at module-load time.
            Browsers without that API (Safari, in-app webviews) crash before React
            mounts. Stub every constructor the package references; the package
            still works correctly on native devices. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              try {
                var g = (typeof globalThis !== 'undefined') ? globalThis : window;
                function stub(name) {
                  if (typeof g[name] === 'undefined') {
                    var F = function(){ this.length = 0; };
                    F.prototype = Object.create(null);
                    g[name] = F;
                  }
                }
                [
                  'SpeechGrammar',
                  'SpeechGrammarList',
                  'webkitSpeechGrammar',
                  'webkitSpeechGrammarList',
                  'SpeechRecognition',
                  'webkitSpeechRecognition',
                  'SpeechRecognitionEvent',
                  'webkitSpeechRecognitionEvent',
                  'SpeechRecognitionError',
                  'webkitSpeechRecognitionError',
                  'SpeechRecognitionErrorEvent',
                  'webkitSpeechRecognitionErrorEvent',
                  'SpeechRecognitionResult',
                  'SpeechRecognitionResultList',
                  'SpeechRecognitionAlternative'
                ].forEach(stub);
              } catch(e) {}
            })();`,
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }
            `,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </body>
    </html>
  );
}
