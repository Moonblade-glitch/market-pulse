#!/usr/bin/env python3
"""Build a compact quarterly comparison from the published 13F snapshots."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "site" / "data"


def aggregate(rows):
    positions = {}
    for row in rows:
        key = (row.get("cusip") or row.get("issuer") or "", row.get("class") or "", row.get("putCall") or "")
        item = positions.setdefault(key, {**row, "shares": 0, "valueUsd": 0})
        item["shares"] += float(row.get("shares") or 0)
        item["valueUsd"] += float(row.get("valueUsd") or 0)
    return positions


def main():
    meta = json.loads((DATA / "13f-managers.json").read_text(encoding="utf-8"))
    managers = []
    for manager in meta.get("managers", []):
        source = DATA / manager["holdingsFile"]
        holdings = json.loads(source.read_text(encoding="utf-8"))
        current = aggregate(holdings.get("currentHoldings", []))
        previous = aggregate(holdings.get("previousHoldings", []))
        comparable = bool(current and previous)
        rows = []
        if comparable:
            for key in sorted(current.keys() | previous.keys()):
                now, before = current.get(key), previous.get(key)
                item = now or before
                old_shares = before["shares"] if before else 0
                new_shares = now["shares"] if now else 0
                delta = new_shares - old_shares
                status = ("new" if not before else "exit" if not now else
                          "increase" if delta > 0 else "reduce" if delta < 0 else "unchanged")
                reference = now if delta > 0 else before if delta < 0 else None
                volume = (round(abs(delta) * reference["valueUsd"] / reference["shares"], 2)
                          if reference and reference["shares"] > 0 and reference["valueUsd"] > 0 else None)
                rows.append([item.get("issuer", ""), key[0], key[1], key[2], status,
                             old_shares, new_shares, volume, item.get("accession", "")])
        managers.append({"cik": manager["cik"], "comparable": comparable, "rows": rows})
    payload = {"version": 1, "snapshotGeneratedAt": meta.get("generatedAt"), "currentPeriod": meta.get("currentPeriod"),
               "previousPeriod": meta.get("previousPeriod"), "managers": managers}
    target = DATA / "13f-comparison.json"
    content = (json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    if len(content) >= 100_000_000:
        raise RuntimeError("Comparison exceeds GitHub's file size limit")
    target.write_bytes(content)
    print(f"Built quarterly comparison for {len(managers)} managers ({len(content)} bytes)")


if __name__ == "__main__":
    main()
