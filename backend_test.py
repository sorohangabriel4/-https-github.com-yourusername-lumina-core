"""
Backend test for Lumina TRUE streaming endpoint.

Endpoint:  POST {BACKEND_URL}/api/lumina/chat/stream
Body:      {"session_id": "...", "message": "..."}

Verifies:
  1. 200 OK + Content-Type: text/event-stream
  2. SSE frames arrive PROGRESSIVELY (true token streaming, not fake)
  3. First frame is type=meta with model == "openai/gpt-5.1"
  4. Chunks concatenate into coherent English
  5. Stream ends with type=done
  6. Same behaviour for math / fast / code intents
"""
from __future__ import annotations

import json
import os
import time
from typing import Any

import requests

# Per testing protocol: use the public URL from frontend env, not localhost.
# The Expo frontend uses EXPO_PUBLIC_BACKEND_URL (this codebase's analogue of
# REACT_APP_BACKEND_URL).
BACKEND_URL = (
    os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    or os.environ.get("REACT_APP_BACKEND_URL")
    or "https://emergent-demo-41.preview.emergentagent.com"
).rstrip("/")

STREAM_URL = f"{BACKEND_URL}/api/lumina/chat/stream"


def run_stream(message: str, session_id: str) -> dict[str, Any]:
    """Hit the streaming endpoint and collect detailed timing data.

    Returns a dict with: status, content_type, meta, chunks (list of
    (elapsed_ms, text)), done_seen, error_seen, full_reply,
    first_chunk_latency_ms, total_duration_ms.
    """
    payload = {"session_id": session_id, "message": message}
    t0 = time.perf_counter()
    result: dict[str, Any] = {
        "message": message,
        "session_id": session_id,
        "status": None,
        "content_type": None,
        "meta": None,
        "chunks": [],          # list of (elapsed_ms, text)
        "done_seen": False,
        "error_seen": None,
        "full_reply": "",
        "first_chunk_latency_ms": None,
        "total_duration_ms": None,
        "num_chunks": 0,
        "model_from_meta": None,
        "intent_from_meta": None,
    }
    try:
        with requests.post(
            STREAM_URL,
            json=payload,
            stream=True,
            timeout=120,
            headers={"Accept": "text/event-stream"},
        ) as r:
            result["status"] = r.status_code
            result["content_type"] = r.headers.get("content-type", "")
            if r.status_code != 200:
                result["error_seen"] = f"HTTP {r.status_code}: {r.text[:300]}"
                return result

            # iter_lines yields one line at a time. For SSE each event ends
            # with a blank line. We only care about `data: {...}` lines.
            # Use decode_unicode=True for text.
            for raw in r.iter_lines(decode_unicode=True):
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                if not raw:
                    continue  # SSE event separator
                if not raw.startswith("data:"):
                    continue
                payload_str = raw[len("data:"):].strip()
                if not payload_str:
                    continue
                try:
                    evt = json.loads(payload_str)
                except json.JSONDecodeError:
                    continue
                etype = evt.get("type")
                if etype == "meta":
                    result["meta"] = evt
                    result["model_from_meta"] = evt.get("model")
                    result["intent_from_meta"] = evt.get("intent")
                elif etype == "chunk":
                    text = evt.get("text", "")
                    result["chunks"].append((elapsed_ms, text))
                    result["full_reply"] += text
                    if result["first_chunk_latency_ms"] is None:
                        result["first_chunk_latency_ms"] = elapsed_ms
                elif etype == "done":
                    result["done_seen"] = True
                    break
                elif etype == "error":
                    result["error_seen"] = evt.get("message", "unknown")
                    break
    except requests.RequestException as e:
        result["error_seen"] = f"RequestException: {e}"

    result["total_duration_ms"] = (time.perf_counter() - t0) * 1000.0
    result["num_chunks"] = len(result["chunks"])
    return result


def analyse_streaming_pattern(chunks: list[tuple[float, str]]) -> dict[str, Any]:
    """Determine if chunks arrived progressively (TRUE) or bunched (FAKE).

    Heuristic: if ALL chunks arrived inside a 100ms window, it's fake.
    Otherwise, examine spread and inter-chunk gaps.
    """
    if len(chunks) < 2:
        return {
            "verdict": "INSUFFICIENT_DATA",
            "spread_ms": 0.0,
            "avg_gap_ms": 0.0,
            "max_gap_ms": 0.0,
        }
    times = [c[0] for c in chunks]
    spread = times[-1] - times[0]
    gaps = [times[i + 1] - times[i] for i in range(len(times) - 1)]
    avg_gap = sum(gaps) / len(gaps)
    max_gap = max(gaps)

    # TRUE streaming: spread > 300ms AND multiple non-trivial gaps
    non_trivial_gaps = sum(1 for g in gaps if g > 20.0)
    verdict = (
        "TRUE_STREAMING"
        if spread > 300.0 and non_trivial_gaps >= max(2, len(gaps) // 4)
        else "FAKE_STREAMING"
    )
    return {
        "verdict": verdict,
        "spread_ms": spread,
        "avg_gap_ms": avg_gap,
        "max_gap_ms": max_gap,
        "non_trivial_gaps": non_trivial_gaps,
        "total_gaps": len(gaps),
    }


def print_report(label: str, res: dict[str, Any]) -> dict[str, Any]:
    print(f"\n{'=' * 78}")
    print(f"TEST: {label}")
    print(f"Message: {res['message']!r}")
    print(f"Session: {res['session_id']}")
    print(f"URL:     {STREAM_URL}")
    print(f"{'-' * 78}")
    print(f"HTTP status          : {res['status']}")
    print(f"Content-Type         : {res['content_type']}")
    print(f"Error seen           : {res['error_seen']}")
    print(f"Meta event           : {res['meta']}")
    print(f"model_from_meta      : {res['model_from_meta']}")
    print(f"intent_from_meta     : {res['intent_from_meta']}")
    print(f"num_chunks           : {res['num_chunks']}")
    print(f"first_chunk_latency  : "
          f"{res['first_chunk_latency_ms']:.1f} ms" if res['first_chunk_latency_ms'] is not None else "first_chunk_latency  : n/a")
    print(f"total_duration       : {res['total_duration_ms']:.1f} ms")
    print(f"done_seen            : {res['done_seen']}")

    pattern = analyse_streaming_pattern(res["chunks"])
    print(f"spread (first→last)  : {pattern['spread_ms']:.1f} ms")
    print(f"avg inter-chunk gap  : {pattern['avg_gap_ms']:.1f} ms")
    print(f"max inter-chunk gap  : {pattern['max_gap_ms']:.1f} ms")
    print(f"non-trivial gaps     : {pattern.get('non_trivial_gaps')}/{pattern.get('total_gaps')}")
    print(f"STREAMING VERDICT    : {pattern['verdict']}")
    print(f"{'-' * 78}")
    reply = res["full_reply"].strip()
    print(f"Full reply ({len(reply)} chars):")
    print(reply if reply else "<empty>")
    print(f"{'-' * 78}")
    # Show first few chunk arrival timestamps so the pattern is visible.
    print("First 12 chunk arrivals (elapsed_ms, repr(text)):")
    for (t_ms, txt) in res["chunks"][:12]:
        print(f"  {t_ms:8.1f} ms   {txt!r}")
    if len(res["chunks"]) > 12:
        print(f"  ... ({len(res['chunks']) - 12} more)")
    print(f"{'=' * 78}")
    return pattern


def main() -> int:
    print(f"BACKEND_URL = {BACKEND_URL}")
    print(f"STREAM_URL  = {STREAM_URL}")

    # Quick /api/ sanity
    try:
        r = requests.get(f"{BACKEND_URL}/api/", timeout=10)
        print(f"GET /api/ -> {r.status_code} {r.text[:80]!r}")
    except Exception as e:
        print(f"GET /api/ failed: {e}")

    cases = [
        ("Primary greeting (creative)", "test-stream-1",
         "Say hello in exactly five words."),
        ("Math intent",                  "test-stream-math",
         "plot y = sin(x)"),
        ("Fast intent",                  "test-stream-fast",
         "What's 2+2?"),
        ("Code intent",                  "test-stream-code",
         "write a python hello world"),
    ]

    failures: list[str] = []
    summaries: list[dict[str, Any]] = []

    for label, sid, msg in cases:
        res = run_stream(msg, sid)
        pattern = print_report(label, res)

        # Pass/fail gates
        if res["status"] != 200:
            failures.append(f"[{label}] HTTP != 200 (got {res['status']})")
        ct = (res["content_type"] or "").lower()
        if "text/event-stream" not in ct:
            failures.append(f"[{label}] Content-Type is '{res['content_type']}', expected text/event-stream")
        if res["meta"] is None:
            failures.append(f"[{label}] No meta event received")
        else:
            if res["model_from_meta"] != "openai/gpt-5.1":
                failures.append(
                    f"[{label}] meta.model = {res['model_from_meta']!r}, expected 'openai/gpt-5.1'"
                )
        if res["num_chunks"] == 0:
            failures.append(f"[{label}] Zero chunk events received")
        if not res["done_seen"]:
            failures.append(f"[{label}] No 'done' event received")
        if not res["full_reply"].strip():
            failures.append(f"[{label}] Concatenated reply is empty")
        if pattern["verdict"] == "FAKE_STREAMING" and res["num_chunks"] > 1:
            failures.append(
                f"[{label}] Streaming verdict = FAKE (spread={pattern['spread_ms']:.1f}ms, "
                f"non-trivial gaps={pattern.get('non_trivial_gaps')}/{pattern.get('total_gaps')})"
            )

        summaries.append({
            "label": label,
            "status": res["status"],
            "content_type": res["content_type"],
            "model_from_meta": res["model_from_meta"],
            "intent_from_meta": res["intent_from_meta"],
            "num_chunks": res["num_chunks"],
            "first_chunk_latency_ms": res["first_chunk_latency_ms"],
            "total_duration_ms": res["total_duration_ms"],
            "spread_ms": pattern["spread_ms"],
            "verdict": pattern["verdict"],
            "done_seen": res["done_seen"],
            "reply_preview": res["full_reply"].strip()[:140],
        })

    print("\n\n" + "#" * 78)
    print("# FINAL SUMMARY")
    print("#" * 78)
    for s in summaries:
        fcl = s['first_chunk_latency_ms']
        fcl_s = f"{fcl:.0f}ms" if isinstance(fcl, (int, float)) else "n/a"
        print(
            f"- {s['label']:30s} "
            f"intent={s['intent_from_meta']:<10} "
            f"model={s['model_from_meta']:<16} "
            f"chunks={s['num_chunks']:>4} "
            f"first={fcl_s:>7} "
            f"total={s['total_duration_ms']:.0f}ms "
            f"spread={s['spread_ms']:.0f}ms "
            f"verdict={s['verdict']} "
            f"done={s['done_seen']}"
        )
        print(f"    reply: {s['reply_preview']}")

    print("\n" + ("PASS" if not failures else f"FAIL ({len(failures)} issues)"))
    for f in failures:
        print(f"  ✗ {f}")

    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
