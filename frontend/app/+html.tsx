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

        {/* 🜂 PWA — Progressive Web App manifest + theming
            On Windows 10/11 Edge & Chrome surface an "Install Lumina" button
            in the address bar. Once installed, Lumina runs as a real desktop
            window with its own taskbar icon, start-menu entry, and offline
            shell (see /sw.js for the service-worker cache strategy). */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#00ffff" media="(prefers-color-scheme: dark)" />
        <meta name="theme-color" content="#00ffff" media="(prefers-color-scheme: light)" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Lumina" />
        <meta name="application-name" content="Lumina" />
        <meta name="msapplication-TileColor" content="#000000" />
        <meta name="msapplication-TileImage" content="/icon-192.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />

        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />

        {/* 🜂 Register the service worker (silent on http; only registers on https
            and localhost, which is the spec). Failures are swallowed so dev
            previews don't crash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              if (typeof window === 'undefined') return;
              if (!('serviceWorker' in navigator)) return;
              window.addEventListener('load', function(){
                navigator.serviceWorker.register('/sw.js', { scope: '/' })
                  .then(function(reg){
                    // eslint-disable-next-line no-console
                    console.log('[Lumina] SW registered scope=' + reg.scope);
                  })
                  .catch(function(err){
                    // eslint-disable-next-line no-console
                    console.warn('[Lumina] SW registration failed', err);
                  });
              });
              // Expose the install prompt so the app can offer "Install Lumina"
              // from inside the chat UI when desired.
              window.__luminaInstallPrompt = null;
              window.addEventListener('beforeinstallprompt', function(e){
                e.preventDefault();
                window.__luminaInstallPrompt = e;
                try {
                  window.dispatchEvent(new CustomEvent('lumina:installable'));
                } catch(_) {}
              });
              window.addEventListener('appinstalled', function(){
                window.__luminaInstallPrompt = null;
                try {
                  window.dispatchEvent(new CustomEvent('lumina:installed'));
                } catch(_) {}
              });
            })();`,
          }}
        />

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
