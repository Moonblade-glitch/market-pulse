#!/usr/bin/env python3
"""Build Market Pulse's SEC Form 4 transaction history from daily EDGAR indexes."""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

USER_AGENT = os.environ.get("SEC_USER_AGENT", "").strip()
OUTPUT = Path(__file__).resolve().parents[1] / "site" / "data" / "insider-transactions.json"
PREVIOUS_DATA_URL = os.environ.get("PREVIOUS_DATA_URL", "").strip()
LOOKBACK_DAYS = max(1, int(os.environ.get("FORM4_LOOKBACK_DAYS", "7")))
BACKFILL_DAYS = max(LOOKBACK_DAYS, int(os.environ.get("FORM4_BACKFILL_DAYS", "90")))
ARCHIVES = "https://www.sec.gov/Archives"
_last_sec_request = 0.0


def get(url: str, sec: bool = True) -> bytes:
    global _last_sec_request
    if sec and not USER_AGENT:
        raise RuntimeError("SEC_USER_AGENT is missing")
    request = urllib.request.Request(url, headers={
        "User-Agent": USER_AGENT or "MarketPulse/1.0",
        "Accept": "application/xml,text/plain,application/json,*/*",
    })
    for attempt in range(3):
        if sec:
            time.sleep(max(0, 0.14 - (time.monotonic() - _last_sec_request)))
            _last_sec_request = time.monotonic()
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code not in {429, 500, 502, 503, 504} or attempt == 2:
                raise
            time.sleep(2 ** attempt)
    raise RuntimeError("Request failed")


def field(node: ET.Element | None, name: str) -> str:
    if node is None:
        return ""
    for child in node.iter():
        if child.tag.rsplit("}", 1)[-1] != name:
            continue
        value = next((part.text.strip() for part in child.iter()
                      if part.tag.rsplit("}", 1)[-1] == "value" and part.text and part.text.strip()), "")
        return value or (child.text or "").strip()
    return ""


def index_filings(raw: bytes) -> list[dict[str, str]]:
    if b"CIK|Company Name|Form Type|Date Filed|File Name" not in raw:
        raise ValueError("SEC response is not a daily master index")
    filings = {}
    for line in raw.decode("latin-1").splitlines():
        parts = line.split("|")
        if len(parts) != 5 or parts[2] not in {"4", "4/A"}:
            continue
        cik, _, form, date, path = parts
        match = re.fullmatch(r"edgar/data/[0-9]+/([0-9]{10}-[0-9]{2}-[0-9]{6})\.txt", path)
        if not match or not cik.isdigit():
            continue
        accession = match.group(1)
        # The master index can list the same submission under both owner and issuer.
        filings.setdefault(accession, {"cik": cik, "accession": accession, "date": date, "form": form})
    return list(filings.values())


def parse_submission(raw: bytes, filing: dict[str, str]) -> list[dict[str, object]]:
    match = re.search(rb"<ownershipDocument\b.*?</ownershipDocument>", raw, re.I | re.S)
    if not match:
        raise ValueError("Ownership XML missing from SEC submission")
    root = ET.fromstring(match.group())
    issuer = next((n for n in root.iter() if n.tag.rsplit("}", 1)[-1] == "issuer"), None)
    if issuer is None:
        raise ValueError("Issuer missing from ownership XML")
    owners = [n for n in root.iter() if n.tag.rsplit("}", 1)[-1] == "reportingOwner"]
    names = list(dict.fromkeys(field(owner, "rptOwnerName") for owner in owners))
    roles = []
    for owner in owners:
        relationship = next((n for n in owner.iter() if n.tag.rsplit("}", 1)[-1] == "reportingOwnerRelationship"), None)
        title = field(relationship, "officerTitle")
        if title:
            roles.append(title)
        for key, label in (("isDirector", "Director"), ("isOfficer", "Officer"), ("isTenPercentOwner", "10%-Owner")):
            if field(relationship, key) == "1":
                roles.append(label)
    accession = filing["accession"]
    base = f"{ARCHIVES}/edgar/data/{filing['cik']}/{accession.replace('-', '')}"
    results = []
    for transaction in root.iter():
        if transaction.tag.rsplit("}", 1)[-1] != "nonDerivativeTransaction":
            continue
        code = field(transaction, "transactionCode")
        if code not in {"P", "S"}:
            continue
        date = field(transaction, "transactionDate")
        try:
            datetime.strptime(date, "%Y-%m-%d")
            shares = float(field(transaction, "transactionShares"))
            price_raw = field(transaction, "transactionPricePerShare")
            price = float(price_raw) if price_raw else None
        except ValueError:
            continue
        if shares <= 0:
            continue
        results.append({
            "id": f"{accession.replace('-', '')}-{len(results) + 1}",
            "code": code, "company": field(issuer, "issuerName"),
            "symbol": field(issuer, "issuerTradingSymbol"),
            "insider": ", ".join(n for n in names if n),
            "role": ", ".join(dict.fromkeys(roles)),
            "transactionDate": date,
            "filingDate": datetime.strptime(filing["date"], "%Y%m%d").date().isoformat(),
            "shares": shares, "priceUsd": price,
            "valueUsd": round(shares * price, 2) if price is not None else None,
            "formType": filing["form"], "filingUrl": f"{base}/{accession}-index.htm",
        })
    return results


def main() -> None:
    previous = {}
    local = {}
    if OUTPUT.exists():
        try:
            local = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
    if PREVIOUS_DATA_URL:
        try:
            previous = json.loads(get(PREVIOUS_DATA_URL, sec=False))
        except (OSError, ValueError) as error:
            print(f"::warning::Could not load published history: {error}")
    if not isinstance(previous, dict):
        previous = {}
    if isinstance(local, dict) and str(local.get("generatedAt") or "") > str(previous.get("generatedAt") or ""):
        previous = local
    if not USER_AGENT:
        print("::warning::SEC_USER_AGENT missing. Keeping existing data.")
        return

    today = datetime.now(timezone.utc).date()
    cutoff = (today - timedelta(days=180)).isoformat()
    indexed = set(previous.get("indexedDates", []))
    pending = {f["accession"]: f for f in previous.get("pendingFilings", [])
               if isinstance(f, dict) and "accession" in f}
    rows = {r["id"]: r for r in previous.get("transactions", [])
            if isinstance(r, dict) and r.get("id") and str(r.get("transactionDate", "")) >= cutoff}
    index_errors = []
    # Today's index can still change while EDGAR accepts filings.
    for offset in range(LOOKBACK_DAYS - 1, 0, -1):
        day = today - timedelta(days=offset)
        key = day.strftime("%Y%m%d")
        if day.weekday() >= 5 or key in indexed:
            continue
        quarter = (day.month - 1) // 3 + 1
        url = f"{ARCHIVES}/edgar/daily-index/{day.year}/QTR{quarter}/master.{key}.idx"
        try:
            filings = index_filings(get(url))
        except (OSError, ValueError) as error:
            index_errors.append(key)
            print(f"::warning::Daily index {key} unavailable: {error}")
            continue
        for filing in filings:
            pending.setdefault(filing["accession"], filing)
        indexed.add(key)
        print(f"Indexed {key}: {len(filings)} unique Form 4 submissions.", flush=True)

    # Backfill one older available day per run to keep SEC traffic manageable.
    for offset in range(LOOKBACK_DAYS, BACKFILL_DAYS):
        day = today - timedelta(days=offset)
        key = day.strftime("%Y%m%d")
        if day.weekday() >= 5 or key in indexed:
            continue
        quarter = (day.month - 1) // 3 + 1
        try:
            filings = index_filings(get(f"{ARCHIVES}/edgar/daily-index/{day.year}/QTR{quarter}/master.{key}.idx"))
        except (OSError, ValueError):
            continue
        for filing in filings:
            pending.setdefault(filing["accession"], filing)
        indexed.add(key)
        print(f"Backfilled {key}: {len(filings)} unique Form 4 submissions.", flush=True)
        break

    # Keep each run bounded and prioritize the most recent filings.
    batch_size = max(1, int(os.environ.get("FORM4_BATCH_SIZE", "500")))
    batch = sorted(pending.items(), key=lambda item: (item[1].get("date", ""), item[0]), reverse=True)[:batch_size]
    attempted = len(batch)
    for accession, filing in batch:
        url = f"{ARCHIVES}/edgar/data/{filing['cik']}/{accession.replace('-', '')}/{accession}.txt"
        try:
            extracted = parse_submission(get(url), filing)
            for row in extracted:
                rows[str(row["id"])] = row
            del pending[accession]
        except (OSError, ValueError, ET.ParseError) as error:
            print(f"::warning::Form 4 {accession} will be retried: {error}", flush=True)

    transactions = sorted(rows.values(), key=lambda r: (str(r["transactionDate"]), float(r.get("valueUsd") or 0)), reverse=True)
    indexed = sorted(day for day in indexed if day >= (today - timedelta(days=180)).strftime("%Y%m%d"))
    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "SEC EDGAR daily master indexes and Form 4 ownership XML",
        "indexedDates": indexed, "pendingFilings": list(pending.values()),
        "indexErrors": index_errors, "filingsAttempted": attempted,
        "filingsParsed": sum(1 for accession, _ in batch if accession not in pending), "filingsSkipped": len(pending),
        "transactions": transactions,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUTPUT.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(OUTPUT)
    print(f"Published {len(transactions)} P/S rows. Parsed {payload['filingsParsed']}/{attempted} submissions, {len(pending)} pending.", flush=True)


if __name__ == "__main__":
    main()
