#!/usr/bin/env python3
"""Build a compact, two-quarter Form 13F comparison from SEC bulk files."""
from __future__ import annotations

import csv
import gzip
import html.parser
import io
import json
import os
import re
import sys
import urllib.request
import zipfile
import zlib
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "site" / "data" / "13f-managers.json"
INDEX_URL = "https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets"
# SEC filer CIKs identify the selected entities across name changes. Bank ranks
# use reported 13F value within this list. Central banks are excluded.
BANK_CIKS = {
    "93751", "895421", "19617", "70858", "886982", "73124", "1610520",
    "1000275", "72971", "1390777", "312069", "948046", "927971", "831001",
    "1166588", "873630", "713676", "1475365", "926171", "946431",
    "1694217", "36104", "92230", "720672",
}
# A curated set of active, value, growth, macro and quantitative managers.
# Each entry is a distinct 13F filer, and is included only when it reports.
FUND_CIKS = {
    "1423053", "1167557", "1067983", "1273087", "1164508", "1009207",
    "200217", "763212", "1179392", "1729829", "1318757", "1758720",
    "1759654", "1088875", "1603466", "1218710", "1037389", "1135730",
    "1697233", "1510387", "1647251", "1103804", "1747057", "2026053",
    "1791786", "1036325", "1350694", "1167483", "1697748", "1061165",
    "1387322", "1541617", "1034524", "1595082", "1029160", "1656456",
    "1418814", "1138995", "1602189", "1517137", "1040273", "1112520",
    "1709323", "1345471", "1056831", "1061768", "1536411",
    "2045724", "1562087", "1765681",
}
# Publicly indexed references to historical Wall St Engine posts.
WALL_ST_ENGINE_REFERENCES = {
    "2026053": "https://cashtags.cognicode.org/ticker/SPGI",
    "1536411": "https://fourweekmba.com/ai-druckenmiller-cut-tsmc-94-5-in-q3-added-seagate-13f-shows/",
    "1067983": "https://deepnewz.com/stocks/berkshire-hathaway-exits-citigroup-nu-boosts-constellation-brands-to-6-6-12-5cadf34e",
    "1656456": "https://nitter.gq/Dr_XiaolinChen",
    "1037389": "https://fourweekmba.com/ai-renaissance-cut-nvidia-99-7-in-q3-new-621m-spacex-stake/",
    "2045724": "https://www.nitter.gq/sethjkramer",
    "1562087": "https://nitter.cf/wallstengine/highlights?sort=popular",
    "1765681": "https://teapawt.org/kongbaest?cursor=DAAHCgABHXSHst7__-4LAAIAAAATMjEyMTQxMjcyNzk1MjMxMDUyMAgAAwAAAAIAAA",
}
SELECTION_VERSION = 3


class Links(html.parser.HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            href = dict(attrs).get("href", "")
            path = href.lower().split("?", 1)[0].split("#", 1)[0]
            if path.endswith(".zip") and ("form13f" in path or "form-13f-data-sets" in path):
                self.urls.append(href)


def get(url: str) -> bytes:
    agent = os.environ.get("SEC_USER_AGENT", "MarketPulse research contact market-pulse@example.com")
    req = urllib.request.Request(url, headers={"User-Agent": agent, "Accept-Encoding": "gzip, deflate"})
    with urllib.request.urlopen(req, timeout=180) as response:
        data = response.read()
        encoding = (response.headers.get("Content-Encoding") or "").lower().strip()
        if encoding == "gzip" or data.startswith(b"\x1f\x8b"):
            return gzip.decompress(data)
        if encoding == "deflate":
            try:
                return zlib.decompress(data)
            except zlib.error:
                return zlib.decompress(data, -zlib.MAX_WBITS)
        return data


def latest_urls() -> list[str]:
    page = get(INDEX_URL).decode("utf-8", "replace")
    parser = Links()
    parser.feed(page)
    urls = list(dict.fromkeys(parser.urls))
    if len(urls) < 2:
        # Some SEC page responses encode or wrap download links in markup that
        # HTMLParser does not expose as ordinary anchors. Recover ZIP URLs from
        # the same official page before treating the refresh as unavailable.
        candidates = re.findall(r"(?:https?://[^\s\"'<>]+|/[^\s\"'<>]+)\.zip(?:\?[^\s\"'<>]*)?", page, re.IGNORECASE)
        urls = list(dict.fromkeys(candidates))
    if len(urls) < 2:
        title = re.search(r"<title[^>]*>(.*?)</title>", page, re.IGNORECASE | re.DOTALL)
        title_text = re.sub(r"\s+", " ", title.group(1)).strip() if title else "no HTML title"
        raise RuntimeError(f"Expected latest and previous SEC 13F ZIP links; found {len(urls)} (SEC page: {title_text})")
    from urllib.parse import urljoin
    return [urljoin(INDEX_URL, url) for url in urls[:2]]


def member_name(zf: zipfile.ZipFile, table: str) -> str:
    suffix = f"/{table}.TSV"
    for name in zf.namelist():
        if name.upper().endswith(suffix) or name.upper() == f"{table}.TSV":
            return name
    raise RuntimeError(f"SEC ZIP does not contain {table}.tsv")


def rows(zf: zipfile.ZipFile, table: str):
    with zf.open(member_name(zf, table)) as raw:
        stream = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")
        yield from csv.DictReader(stream, delimiter="\t")


def iso_date(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    for fmt in ("%d-%b-%Y", "%Y-%m-%d", "%m/%d/%Y"):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    return value


def accession(row: dict) -> str:
    return (row.get("ACCESSION_NUMBER") or "").strip()


def main() -> None:
    urls = latest_urls()
    old = {}
    if OUTPUT.exists():
        try:
            old = json.loads(OUTPUT.read_text(encoding="utf-8"))
            if old.get("layoutVersion") == 2 and old.get("selectionVersion") == SELECTION_VERSION and old.get("datasetUrls") == urls:
                print("SEC 13F datasets are unchanged; keeping the existing snapshot")
                return
        except (ValueError, OSError):
            pass
    print("SEC datasets:", *urls, sep="\n  ")
    zips = [zipfile.ZipFile(io.BytesIO(get(url))) for url in urls]
    reports = {}
    cover = {}
    summary_values = {}
    for zf in zips:
        for row in rows(zf, "SUBMISSION"):
            kind = (row.get("SUBMISSIONTYPE") or "").strip().upper()
            if kind not in {"13F-HR", "13F-HR/A"}:
                continue
            period = iso_date(row.get("PERIODOFREPORT", ""))
            cik = re.sub(r"\D", "", row.get("CIK", "")).lstrip("0") or "0"
            acc = accession(row)
            if not (period and acc and cik):
                continue
            filed = iso_date(row.get("FILING_DATE", ""))
            candidate = {"cik": cik, "period": period, "filed": filed, "accession": acc, "type": kind}
            key = (cik, period)
            if key not in reports or (filed, acc) > (reports[key]["filed"], reports[key]["accession"]):
                reports[key] = candidate
        for row in rows(zf, "COVERPAGE"):
            acc = accession(row)
            if acc:
                cover[acc] = (row.get("FILINGMANAGER_NAME") or "").strip()
        for row in rows(zf, "SUMMARYPAGE"):
            acc = accession(row)
            if acc:
                try:
                    summary_values[acc] = int(float(row.get("TABLEVALUETOTAL") or 0))
                except ValueError:
                    summary_values[acc] = 0

    periods = sorted({item["period"] for item in reports.values()})
    if len(periods) < 2:
        raise RuntimeError(f"Need two report periods in latest SEC datasets; found {periods}")
    current_period, previous_period = periods[-1], periods[-2]
    relevant = {key: item for key, item in reports.items() if item["period"] in {current_period, previous_period}}
    current_managers = {}
    for (cik, period), item in relevant.items():
        if period == current_period:
            name = cover.get(item["accession"], "") or f"13F Manager (CIK {cik})"
            current_managers[cik] = {"cik": cik, "name": name, "period": current_period, "filed": item["filed"], "accession": item["accession"], "valueUsd": summary_values.get(item["accession"], 0), "currentHoldings": [], "previousHoldings": []}
    # Rank managers from each filing's SEC summary total, then retain positions only for selected managers.
    ranked = sorted(current_managers.values(), key=lambda m: (-m["valueUsd"], m["name"].casefold()))
    banks = [m for m in ranked if m["cik"] in BANK_CIKS][:15]
    funds = [m for m in ranked if m["cik"] in FUND_CIKS and m["cik"] not in BANK_CIKS]
    managers = banks + funds
    chosen_ciks = {m["cik"] for m in managers}
    chosen_reports = [item for item in relevant.values() if item["cik"] in chosen_ciks]
    selected_by_accession = {item["accession"]: item for item in chosen_reports}
    holdings_by_key = {}
    for zf in zips:
        for row in rows(zf, "INFOTABLE"):
            report = selected_by_accession.get(accession(row))
            if not report:
                continue
            value = int(float(row.get("VALUE") or 0))
            if report["period"] < "2023-01-03":
                value *= 1000
            share_text = row.get("SSHPRNAMT") or "0"
            try:
                shares = float(share_text.replace(",", ""))
            except ValueError:
                shares = 0
            item = {"issuer": (row.get("NAMEOFISSUER") or "").strip(), "class": (row.get("TITLEOFCLASS") or "").strip(), "cusip": (row.get("CUSIP") or "").strip(), "shares": shares, "valueUsd": value, "putCall": (row.get("PUTCALL") or "").strip(), "accession": report["accession"]}
            holdings_by_key.setdefault((report["cik"], report["period"]), []).append(item)

    for manager in managers:
        current = holdings_by_key.get((manager["cik"], current_period), [])
        previous = holdings_by_key.get((manager["cik"], previous_period), [])
        manager["currentHoldings"] = current
        manager["previousHoldings"] = previous
        manager["valueUsd"] = sum(row["valueUsd"] for row in current)
    for category, group in (("bank", banks), ("fund", funds)):
        for rank, manager in enumerate(group, 1):
            manager["category"] = category
            manager["rank"] = rank
            if category == "fund" and manager["cik"] in WALL_ST_ENGINE_REFERENCES:
                manager["wallStEngineReference"] = WALL_ST_ENGINE_REFERENCES[manager["cik"]]
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    holdings_dir = OUTPUT.parent / "13f"
    holdings_dir.mkdir(parents=True, exist_ok=True)
    for manager in managers:
        filename = f"{manager['cik']}.json"
        holdings = {"currentHoldings": manager.pop("currentHoldings"), "previousHoldings": manager.pop("previousHoldings")}
        data = (json.dumps(holdings, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
        if len(data) >= 100_000_000:
            raise RuntimeError(f"13F holdings for CIK {manager['cik']} exceed the GitHub file limit")
        (holdings_dir / filename).write_bytes(data)
        manager["holdingsFile"] = f"13f/{filename}"
    payload = {"layoutVersion": 2, "selectionVersion": SELECTION_VERSION, "generatedAt": datetime.utcnow().replace(microsecond=0).isoformat() + "Z", "datasetUrls": urls, "currentPeriod": current_period, "previousPeriod": previous_period, "managerCount": len(managers), "bankCount": len(banks), "fundCount": len(funds), "source": "SEC Form 13F Data Sets", "managers": managers}
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    # Remove only obsolete generated files referenced by the previous manifest.
    retained = {manager["cik"] for manager in managers}
    for manager in old.get("managers", []):
        cik = str(manager.get("cik") or "")
        if cik.isdigit() and cik not in retained and manager.get("holdingsFile") == f"13f/{cik}.json":
            (holdings_dir / f"{cik}.json").unlink(missing_ok=True)
    print(f"Wrote {len(banks)} banks and {len(funds)} selected fund managers for {current_period} vs {previous_period}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"13F refresh failed: {exc}", file=sys.stderr)
        raise
