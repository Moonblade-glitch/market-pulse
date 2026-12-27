#!/usr/bin/env python3
"""Build the static SEC Form 4 P/S transaction dataset for Market Pulse."""
from __future__ import annotations

import json
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

FEED_URL = (
    "https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&CIK=&type=4"
    "&company=&dateb=&owner=only&start=0&count=100&output=atom"
)
USER_AGENT = "MarketPulseInsiderDashboard/1.0 contact=Market-Pulse-GitHub-Action"
OUTPUT = Path(__file__).resolve().parents[1] / "site" / "data" / "insider-transactions.json"


def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/atom+xml,application/xml,text/html,*/*"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def text(node: ET.Element | None, name: str) -> str:
    if node is None:
        return ""
    for child in node.iter():
        if child.tag.rsplit("}", 1)[-1] == name and child.text:
            return child.text.strip()
    return ""


class Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.values: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            href = dict(attrs).get("href")
            if href and href.lower().endswith(".xml"):
                self.values.append(href)


def parse_filing(filing_url: str, filing_date: str, accession: str) -> list[dict[str, object]]:
    page = get(filing_url).decode("utf-8", "replace")
    parser = Links()
    parser.feed(page)
    xml_links = [urljoin(filing_url, link) for link in parser.values]
    primary = next((link for link in xml_links if re.search(r"primary_doc\.xml$", link, re.I)), None)
    if primary is None:
        primary = next((link for link in xml_links if "ownership" in link.lower()), None)
    if primary is None and xml_links:
        primary = xml_links[0]
    if not primary:
        return []
    root = ET.fromstring(get(primary))
    issuer = next((node for node in root.iter() if node.tag.rsplit("}", 1)[-1] == "issuer"), None)
    company = text(issuer, "issuerName")
    symbol = text(issuer, "issuerTradingSymbol")
    owners = [node for node in root.iter() if node.tag.rsplit("}", 1)[-1] == "reportingOwner"]
    owner_names = [text(owner, "rptOwnerName") for owner in owners]
    roles: list[str] = []
    for owner in owners:
        relationship = next((n for n in owner.iter() if n.tag.rsplit("}", 1)[-1] == "reportingOwnerRelationship"), None)
        if relationship is not None:
            title = text(relationship, "officerTitle")
            flags = []
            if text(relationship, "isDirector") == "1": flags.append("Director")
            if text(relationship, "isOfficer") == "1": flags.append("Officer")
            if text(relationship, "isTenPercentOwner") == "1": flags.append("10%-Owner")
            roles.extend(([title] if title else []) + flags)
    insider = ", ".join(dict.fromkeys(name for name in owner_names if name))
    role = ", ".join(dict.fromkeys(roles))
    results: list[dict[str, object]] = []
    for transaction in root.iter():
        if transaction.tag.rsplit("}", 1)[-1] != "nonDerivativeTransaction":
            continue
        code = text(transaction, "transactionCode")
        if code not in {"P", "S"}:
            continue
        shares_raw = text(transaction, "transactionShares")
        price_raw = text(transaction, "transactionPricePerShare")
        date = text(transaction, "transactionDate")
        try:
            shares = float(shares_raw) if shares_raw else 0.0
            price = float(price_raw) if price_raw else None
        except ValueError:
            continue
        if shares <= 0 or not date:
            continue
        value = shares * price if price is not None else 0.0
        results.append({
            "id": f"{accession}-{len(results) + 1}", "code": code,
            "company": company, "symbol": symbol, "insider": insider,
            "role": role, "transactionDate": date, "filingDate": filing_date,
            "shares": shares, "priceUsd": price, "valueUsd": value,
            "filingUrl": filing_url,
        })
    return results


def main() -> None:
    feed = ET.fromstring(get(FEED_URL))
    entries: list[tuple[str, str]] = []
    for entry in feed.iter():
        if entry.tag.rsplit("}", 1)[-1] != "entry":
            continue
        filing_url = ""
        for link in entry:
            if link.tag.rsplit("}", 1)[-1] == "link" and link.attrib.get("href", "").endswith("-index.htm"):
                filing_url = link.attrib["href"]
                break
        if not filing_url:
            continue
        match = re.search(r"/([0-9]+)/([0-9]{18})-index\.htm$", filing_url)
        if not match:
            continue
        filing_date = next((child.text[:10] for child in entry if child.tag.rsplit("}", 1)[-1] in {"updated", "published"} and child.text), "")
        accession = match.group(2).replace("-", "")
        entries.append((filing_url, filing_date))
    transactions: list[dict[str, object]] = []
    seen: set[str] = set()
    errors = 0
    for filing_url, filing_date in entries:
        if filing_url in seen:
            continue
        seen.add(filing_url)
        accession_match = re.search(r"/([0-9]{18})-index\.htm$", filing_url)
        accession = accession_match.group(1).replace("-", "") if accession_match else filing_url.rsplit("/", 1)[-1]
        try:
            transactions.extend(parse_filing(filing_url, filing_date, accession))
        except (OSError, ET.ParseError, ValueError, TimeoutError) as error:
            errors += 1
            print(f"Skipped one SEC filing: {error}")
        time.sleep(0.12)
    transactions.sort(key=lambda row: (str(row["transactionDate"]), float(row["valueUsd"])), reverse=True)
    payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "SEC EDGAR Form 4; latest 100 filings from the ownership feed",
        "filingsRead": len(seen), "filingsSkipped": errors,
        "transactions": transactions,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(transactions)} Form 4 P/S transactions from {len(seen)} filings; skipped {errors}.")


if __name__ == "__main__":
    main()
