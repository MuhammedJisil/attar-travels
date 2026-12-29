import { Customer } from "./types";
import { ServiceFieldDefinition, formatFlightTrainTime } from "./service-config";

export interface ParsedTicketResult {
  pnr?: string;
  flightNo?: string;
  sector?: string;
  returnSector?: string;
  travelDate?: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  issueDate?: string; // YYYY-MM-DD
  departureTime?: string; // HH:mm
  arrivalTime?: string; // HH:mm
  travelType?: "Domestic" | "International";
  baggage?: string;
  otherService?: string;
  portal?: string;
  passengerNames?: string;
  passengerCount?: number;
  passportNo?: string;
  phone?: string;
  email?: string;
  totalAmount?: number;
  matchedCustomerId?: string;
  matchedCustomerName?: string;
  primaryLeadName?: string;
  rawText: string;
}

const DOMESTIC_INDIA_AIRPORTS = new Set([
  "CCJ", "COK", "CNN", "TRV", "IXE", "BLR", "BOM", "DEL", "MAA", "HYD",
  "GOI", "GOX", "AMD", "PNQ", "CCU", "ATQ", "JAI", "LKO", "VNS", "IXC",
  "SXR", "GAU", "BBI", "PAT", "IXB", "IXZ", "IXM", "TRZ", "CJB", "VGA",
  "VTZ", "NAG", "IDR", "BHO", "UDR", "JDH", "STV", "BDQ", "RPR", "IXR",
  "MYQ", "HBX", "RJA", "TIR", "IXU", "KQH", "AGR", "DED", "IXL", "KUU",
  "DHM", "AIP", "BHU", "DIU", "JGA", "RAJ", "PNY", "IXJ", "IXS", "DIB",
  "IMF", "AJL", "DMU", "SHL", "IXA", "IXD", "GWL", "JLR", "JRG", "RDP",
  "IXW", "GAY", "IXG", "KLH", "IXY", "BKB", "ISK", "NDC", "NMB", "PBD",
  "PGH", "PYB", "SLV", "SSE", "TEZ", "WGC", "SAG", "KTU", "KNU", "GOP",
]);

const INTERNATIONAL_AIRPORTS = new Set([
  "DXB", "SHJ", "AUH", "DWC", "RKT", "AAN",
  "RUH", "JED", "DMM", "MED", "ELQ", "TIF", "AHB", "TUU", "GIZ", "HAS", "HOF", "YNB", "EAM", "URY",
  "DOH", "MCT", "SLL", "DQM", "KWI", "BAH",
  "SIN", "KUL", "PEN", "JHB", "LGK", "BKI", "KCH",
  "BKK", "HKT", "CNX", "DMK", "HKG", "CMB", "MLE", "DAC", "CGP", "KTM", "PKR",
  "LHR", "LGW", "STN", "LTN", "MAN", "BHX", "EDI", "GLA",
  "FRA", "MUC", "BER", "CDG", "ORY", "AMS", "BRU", "ZRH", "GVA", "FCO", "MXP", "MAD", "BCN", "LIS",
  "VIE", "PRG", "LJU", "ZAG", "BEG", "OTP", "SOF", "ATH", "IST", "SAW", "ESB", "AYT",
  "CAI", "HRG", "SSH", "JNB", "CPT", "NBO", "ADD", "LOS", "ACC",
  "JFK", "EWR", "LGA", "ORD", "IAD", "LAX", "SFO", "DFW", "IAH", "ATL", "BOS", "SEA", "MIA",
  "YYZ", "YVR", "YUL", "SYD", "MEL", "BNE", "PER", "AKL",
  "NRT", "HND", "KIX", "ICN", "TPE", "PVG", "PEK", "CAN", "MNL", "CEB", "SGN", "HAN", "CGK", "DPS",
]);

const ALL_KNOWN_AIRPORTS = new Set([...DOMESTIC_INDIA_AIRPORTS, ...INTERNATIONAL_AIRPORTS]);

const CITY_TO_IATA: Array<[RegExp, string]> = [
  [/\b(?:calicut|kozhikode|karipur)\b/i, "CCJ"],
  [/\b(?:cochin|kochi|nedumbassery)\b/i, "COK"],
  [/\bkannur\b/i, "CNN"],
  [/\b(?:trivandrum|thiruvananthapuram)\b/i, "TRV"],
  [/\bmangalore|mangaluru\b/i, "IXE"],
  [/\b(?:bengaluru|bangalore)\b/i, "BLR"],
  [/\bmumbai\b/i, "BOM"],
  [/\b(?:new\s+delhi|delhi)\b/i, "DEL"],
  [/\bchennai\b/i, "MAA"],
  [/\bhyderabad\b/i, "HYD"],
  [/\bgoa\b/i, "GOI"],
  [/\bahmedabad\b/i, "AMD"],
  [/\bkolkata\b/i, "CCU"],
  [/\bpune\b/i, "PNQ"],
  [/\bcoimbatore\b/i, "CJB"],
  [/\b(?:trichy|tiruchirappalli)\b/i, "TRZ"],
  [/\bmadurai\b/i, "IXM"],
  [/\bdubai\b/i, "DXB"],
  [/\bsharjah\b/i, "SHJ"],
  [/\babu\s+dhabi\b/i, "AUH"],
  [/\bras\s+al\s+khaimah\b/i, "RKT"],
  [/\briyadh\b/i, "RUH"],
  [/\bjeddah\b/i, "JED"],
  [/\bdammam\b/i, "DMM"],
  [/\b(?:madinah|medina)\b/i, "MED"],
  [/\bdoha\b/i, "DOH"],
  [/\bmuscat\b/i, "MCT"],
  [/\bsalalah\b/i, "SLL"],
  [/\bkuwait\b/i, "KWI"],
  [/\bbahrain\b/i, "BAH"],
  [/\bsingapore\b/i, "SIN"],
  [/\bkuala\s+lumpur\b/i, "KUL"],
  [/\bbangkok\b/i, "BKK"],
  [/\blondon\b/i, "LHR"],
  [/\bmanchester\b/i, "MAN"],
  [/\bfrankfurt\b/i, "FRA"],
  [/\bparis\b/i, "CDG"],
  [/\bistanbul\b/i, "IST"],
  [/\bljubljana\b/i, "LJU"],
  [/\btoronto\b/i, "YYZ"],
  [/\bnew\s+york\b/i, "JFK"],
];

const NON_PNR_WORDS = new Set([
  "FLIGHT", "STATUS", "TICKET", "TRAVEL", "REPORT", "ISSUED", "CONFIR", "CONFI", "ADULTS",
  "DIRECT", "RETURN", "SINGLE", "BAGGAG", "AMOUNT", "OFFICE", "CENTRE", "CENTER",
  "ONLINE", "BOOKED", "BOOKING", "PORTAL", "NUMBER", "MOBILE", "TOTALS", "INDIAN", "FEMALE",
  "INFANT", "CABIN1", "CHECKS", "SELECT", "AIRPRT", "DEPART", "ARRIVE", "ARRIVL",
  "SECTOR", "ROUTES", "PASSEN", "RECORD", "BOOKIN", "DETAIL", "DETAILS", "ALHIND", "AKBARS",
  "INDIGO", "SAUDIA", "EMIRAT", "ARABIA", "EXPRES", "FLYNAS", "NOTICE", "CANCEL",
  "REFUND", "BEFORE", "PLEASE", "IMPORT", "VERIFY", "ORIGIN", "CHANGE", "CHARGS",
  "WEIGHT", "PIECES", "ALLOWE", "TERMIN", "NONSTO", "DOMEST", "INTERN", "CALICU",
  "JEDDAH", "RESERV", "REFERE", "ERENCE", "ECONOM", "LOUNGE", "PRIORI", "ETICKT",
  "PAYMEN", "PAYMENT", "PROMOC", "PROMOS", "BASIC1", "FLEXO1", "CLASS1", "ITINER", "SGST18",
]);

const AIRLINE_CODES =
  "IX|6E|AI|SG|QP|UK|G8|9I|S5|EK|FZ|EY|QR|SV|XY|OV|WY|GF|KU|J9|UL|MH|AK|SQ|TR|TG|BA|LH|AF|KL|TK|MS|3L|G9|OD|FD|SL|BI|PR|W5|IR";

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function toIsoDate(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDateToken(str: string): string | null {
  const s = str.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (m) return toIsoDate(Number(m[1]), Number(m[2]), Number(m[3]));

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return toIsoDate(yr, Number(m[2]), Number(m[1]));
  }

  // DD Mon YYYY or DD-Mon-YYYY
  m = s.match(/^(\d{1,2})[\s\-,.]+([A-Za-z]+)[\s\-,.]+(\d{2,4})$/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()];
    if (mon) {
      const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return toIsoDate(yr, mon, Number(m[1]));
    }
  }

  // Mon DD, YYYY
  m = s.match(/^([A-Za-z]+)[\s\-]+(\d{1,2})[\s,]+(\d{2,4})$/);
  if (m) {
    const mon = MONTHS[m[1].toLowerCase()];
    if (mon) {
      const yr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return toIsoDate(yr, mon, Number(m[2]));
    }
  }

  return null;
}

function normalizeTime24(raw: string): string | null {
  const s = raw.trim().toUpperCase();
  const isPM = s.includes("PM");
  const isAM = s.includes("AM");
  const match = s.match(/(\d{1,2})[:.]\s?(\d{2})/);
  if (!match) return null;

  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (isNaN(h) || isNaN(m) || m > 59) return null;

  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  if (h > 23) return null;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function matchDropdownOption(value: string | undefined, options?: string[]): string {
  if (!value || !options || options.length === 0) return value || "";
  const target = value.trim().toLowerCase();

  // Exact or substring match
  const exact = options.find((o) => o.trim().toLowerCase() === target);
  if (exact) return exact;

  const contains = options.find((o) => {
    const lo = o.trim().toLowerCase();
    const loNoSpace = lo.replace(/\s+/g, "");
    const targetNoSpace = target.replace(/\s+/g, "");
    return (
      lo.includes(target) ||
      target.includes(lo) ||
      (targetNoSpace.length >= 4 && (loNoSpace.includes(targetNoSpace) || targetNoSpace.includes(loNoSpace)))
    );
  });
  if (contains) return contains;

  // Token/number overlap score (especially good for "30 kg", "2 piece", "Alhind", etc.)
  const normalizedTarget = target.replace(/(\d+)\s*[x*]\s*(\d+)\s*(kg|kgs|pc|pcs)/gi, "$1 $2 $3").replace(/(\d+)(kg|kgs|pc|pcs)\b/gi, "$1 $2");
  const targetTokens = normalizedTarget.split(/[^a-z0-9]+/).filter(Boolean);
  let bestOpt = "";
  let bestScore = 0;

  for (const opt of options) {
    const lo = opt.trim().toLowerCase();
    const optTokens = lo.replace(/(\d+)(kg|kgs|pc|pcs)\b/gi, "$1 $2").split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;
    for (const t of targetTokens) {
      if (optTokens.includes(t)) {
        // Higher weight for matching numbers like "30", "20", "2"
        score += /^\d+$/.test(t) ? 3 : 2;
      } else if (lo.includes(t) && t.length >= 3) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestOpt = opt;
    }
  }

  return bestScore >= 2 ? bestOpt : "";
}

function cleanPassengerName(raw: string): string {
  return raw
    .replace(/\b(MR|MRS|MS|MISS|MSTR|DR|PROF|MASTER)\.?\s+/gi, "")
    .replace(/\b(ADULT|CHD|CHILD|INF|INFANT|PAX|MALE|FEMALE)\b/gi, "")
    .replace(/[()\[\]\d.,:/\\|*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTicketText(
  rawText: string,
  customers: Customer[] = []
): ParsedTicketResult {
  const result: ParsedTicketResult = { rawText };
  if (!rawText || !rawText.trim()) return result;

  // Normalize common OCR spacing/artifacts while keeping column boundaries for line inspection
  const pipeText = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\u00A0/g, " ")
    // Collapse spaced-out headings like "T I C K E T C O N F I R M A T I O N"
    .replace(/\b(?:[A-Z]\s+){3,}[A-Z]\b/g, (m) => m.replace(/\s+/g, ""));
  const pipeLines = pipeText
    .split("\n")
    .map((l) => l.replace(/\s{3,}/g, " | ").trim())
    .filter(Boolean);

  const lines = pipeLines.map((l) => l.replace(/\s*\|\s*/g, " ").replace(/\s+/g, " ").trim());
  const text = lines.join("\n");

  const isValidPnrCandidate = (cand: string, strictAlpha = false): boolean => {
    const up = cand.toUpperCase().trim();
    if (up.length < 5 || up.length > 8) return false;
    if (NON_PNR_WORDS.has(up)) return false;
    if (/^\d+$/.test(up)) return false; // pure digits are ticket/ref IDs, not 6-char airline PNR
    if (/^\d{1,3}HRS?$/i.test(up)) return false; // e.g. "24HRS"
    if (/^(?:CONFIRMED|COMPLETED|STATUS|ACTIVE|BOARDING|ALLOWED|ECONOMY|BASIC|ONLINE|NORMAL|BOOKING|FORMAT)$/.test(up)) return false;
    if (strictAlpha && /^[A-Z]+$/.test(up)) return false;
    return true;
  };

  // 1. PNR / Booking Reference / Reservation Number
  const priorityPnrRegex =
    /\b(?:Airline\s*PNR|CRS\s*PNR|GDS\s*PNR|PNR(?:\s*\/\s*Booking\s*Ref(?:erence)?)?(?:\s*(?:No|Number|Code|Ref))?|Reservation\s*(?:No|Number|Code|Ref|#))\b(?:\s*[:\-–#/=]\s*|\s+)([A-Z0-9]{5,8})(?:-\d{6,})?\b/gi;
  const secondaryPnrRegex =
    /\b(?:Booking\s*(?:Ref(?:erence)?(?:\s*(?:No|Number|Code|#))?(?:\s*\/\s*PNR)?|ID|Code)|Confirmation\s*(?:No|Number|Code|#)|Record\s*Locator)\b(?:\s*[:\-–#/=]\s*|\s+)([A-Z0-9]{5,8})(?:-\d{6,})?\b/gi;

  for (const pat of [priorityPnrRegex, secondaryPnrRegex]) {
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      const cand = m[1].toUpperCase().trim();
      if (isValidPnrCandidate(cand)) {
        result.pnr = cand;
        break;
      }
    }
    if (result.pnr) break;
  }

  // Handle table-header or stacked badge layouts where PNR sits 1 line above or 1-2 lines below the label
  if (!result.pnr) {
    const headerPnrLabel = /\b(?:Airline\s*PNR|CRS\s*PNR|GDS\s*PNR|PNR(?:\s*\/\s*Booking\s*Ref(?:erence)?)?|Booking\s*Ref(?:erence)?(?:\s*(?:No|Number|\/PNR))?|Reservation\s*(?:No|Number)|Confirmation\s*(?:No|Number))\b/i;
    for (let i = 0; i < pipeLines.length; i++) {
      if (!headerPnrLabel.test(pipeLines[i])) continue;

      // For standalone "Airline PNR" badges (value stacked above label), check i-1 first, otherwise i+1, i-1, i+2
      const isShortStandaloneLabel = pipeLines[i].replace(/\|/g, "").trim().length <= 28;
      const neighborIdxs = (isShortStandaloneLabel ? [i - 1, i + 1, i + 2] : [i + 1, i - 1, i + 2]).filter(
        (idx) => idx >= 0 && idx < pipeLines.length
      );
      for (const nIdx of neighborIdxs) {
        const segs = pipeLines[nIdx].split("|").map((s) => s.trim());
        for (const seg of segs) {
          const matches = seg.matchAll(/\b([A-Z0-9]{5,7})(?:-\d{6,})?\b/g);
          for (const mm of matches) {
            const cand = mm[1].toUpperCase();
            if (isValidPnrCandidate(cand, true)) {
              result.pnr = cand;
              break;
            }
          }
          if (result.pnr) break;
        }
        if (result.pnr) break;
      }
      if (result.pnr) break;
    }
  }

  // Fallback standalone 6-char alphanumeric PNR (must contain both letter & digit)
  if (!result.pnr) {
    const standalone = text.match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}\b/g);
    if (standalone) {
      const valid = standalone.find((c) => isValidPnrCandidate(c, true));
      if (valid) result.pnr = valid;
    }
  }

  // 2. Flight Number (handle "XY- 603", "QR - 72", "IX - 375", "6E 65", "G9427")
  const fltRegex = new RegExp(`\\b(${AIRLINE_CODES})(?:\\s*[-–—]\\s*|\\s+)?(\\d{2,4})\\b`, "gi");
  const flightMatches: string[] = [];
  let fm: RegExpExecArray | null;
  while ((fm = fltRegex.exec(text)) !== null) {
    const code = fm[1].toUpperCase();
    const num = fm[2];
    if (num.length === 4 && (num.startsWith("20") || num.startsWith("19"))) continue;
    const formatted = `${code}-${num}`;
    if (!flightMatches.includes(formatted)) flightMatches.push(formatted);
  }
  if (/salam|0\s*stops?/i.test(text)) {
    // Common OCR digit '0' for letter 'O' in SalamAir "OV774" / "OV211"
    const ocrOvMatches = text.matchAll(/\b0V(?:\s*[-–—]\s*|\s+)?(\d{2,4})\b/gi);
    for (const om of ocrOvMatches) {
      const formatted = `OV-${om[1]}`;
      if (!flightMatches.includes(formatted)) {
        if (flightMatches.length === 1 && text.indexOf(om[0]) < text.indexOf(flightMatches[0].replace("-", ""))) {
          flightMatches.unshift(formatted);
        } else {
          flightMatches.push(formatted);
        }
      }
    }
  }
  if (flightMatches.length === 0) {
    const explicitFlt = text.match(/(?:Flight(?:\s*(?:No|Number|#))?)\s*[:\-]?\s*([A-Z0-9]{2})(?:\s*[-\s]\s*)?(\d{2,4})\b/i);
    if (explicitFlt) {
      flightMatches.push(`${explicitFlt[1].toUpperCase()}-${explicitFlt[2]}`);
    }
  }

  // 3. Sector / Route & Airports (ignore issue-place / metadata / rules lines)
  const routeLines = lines.filter((l, idx) => {
    if (/(?:issue\s*place|issued\s*(?:on|at)|booked\s*on|point\s*of\s*sale|baggage|jammu|srinagar|rules\s+and\s+regulations|add\s*ons)/i.test(l)) {
      return false;
    }
    if (idx > 0 && /issue\s*place/i.test(lines[idx - 1]) && !/\b[A-Z]{3}\b/.test(lines[idx - 1])) {
      return false;
    }
    return true;
  });
  // Prefer lines starting at Travel/Flight Details or Passenger Details (before Segment column rows like "FRA -")
  const headerSectionIdx = routeLines.findIndex((l) =>
    /^(?:FLIGHT\s*DETAILS|TRAVEL\s*DETAILS|Travel\s*Itinerary|PASSENGER\s*DETAILS|Passenger\s*Details|DEPARTURE:)\b/i.test(l)
  );
  const fltSectionIdx = routeLines.findIndex((l) =>
    new RegExp(`\\b(${AIRLINE_CODES})(?:\\s*[-–—]\\s*|\\s+)?\\d{2,4}\\b`, "i").test(l)
  );
  // Step back up to 4 lines above first flight code so headings like "KOZHIKODE TO MUSCAT" aren't sliced off
  const flightSectionIdx = headerSectionIdx >= 0 ? headerSectionIdx : (fltSectionIdx > 0 ? Math.max(0, fltSectionIdx - 4) : fltSectionIdx);
  const prioritizedRouteText = (flightSectionIdx >= 0 ? routeLines.slice(flightSectionIdx) : routeLines).join("\n");
  const routeSearchText = prioritizedRouteText.trim().length > 20 ? prioritizedRouteText : routeLines.join("\n");

  const detectedAirports: string[] = [];
  const pushAirport = (code: string) => {
    const up = code.toUpperCase();
    if (ALL_KNOWN_AIRPORTS.has(up) && detectedAirports[detectedAirports.length - 1] !== up) {
      detectedAirports.push(up);
    }
  };

  // Explicit IATA route pattern like "CCJ - DXB", "COK/SHJ", "FRA - DOH", "COK to AUH"
  const explicitRouteRegex = /\b([A-Z]{3})\s*(?:[-–—→/>]+|\bto\b)\s*([A-Z]{3})(?:\s*(?:[-–—→/>]+|\bto\b)\s*([A-Z]{3}))?\b/g;
  const routeLegs: string[] = [];
  let rm: RegExpExecArray | null;
  while ((rm = explicitRouteRegex.exec(routeSearchText)) !== null) {
    const codes = [rm[1], rm[2], rm[3]].filter(Boolean).map((c) => c.toUpperCase());
    if (codes.every((c) => ALL_KNOWN_AIRPORTS.has(c))) {
      const leg = codes.join("-");
      if (!routeLegs.includes(leg)) routeLegs.push(leg);
      codes.forEach(pushAirport);
    }
  }

  // City-to-City explicit routes like "KOZHIKODE TO MUSCAT", "MUSCAT TO DAMMAM", "Calicut (CCJ) → Dammam"
  const findCityCode = (fragment: string): string | null => {
    const parenCode = fragment.match(/\(([A-Z]{3})\)/);
    if (parenCode && ALL_KNOWN_AIRPORTS.has(parenCode[1])) return parenCode[1];
    for (const [pat, code] of CITY_TO_IATA) {
      if (pat.test(fragment)) return code;
    }
    return null;
  };
  for (const rl of routeLines) {
    const toMatch = rl.match(/\b([A-Za-z()\s]{3,28}?)\s+(?:to|TO|->|→)\s+([A-Za-z()\s]{3,28})/);
    if (toMatch) {
      const c1 = findCityCode(toMatch[1]);
      const c2 = findCityCode(toMatch[2]);
      if (c1 && c2 && c1 !== c2) {
        const leg = `${c1}-${c2}`;
        if (!routeLegs.includes(leg)) routeLegs.push(leg);
        pushAirport(c1);
        pushAirport(c2);
      }
    }
  }

  // Also scan ordered occurrences of known airport codes (skipping BOM-style issue places)
  const tokenCodes = routeSearchText.match(/\b[A-Z]{3}\b/g) || [];
  for (const tc of tokenCodes) {
    if (ALL_KNOWN_AIRPORTS.has(tc)) {
      pushAirport(tc);
    }
  }

  // City names fallback
  const cityHits: Array<{ idx: number; code: string }> = [];
  for (const [pat, code] of CITY_TO_IATA) {
    const m = pat.exec(routeSearchText);
    if (m) cityHits.push({ idx: m.index, code });
  }
  cityHits.sort((a, b) => a.idx - b.idx);
  if (detectedAirports.length < 2) {
    for (const ch of cityHits) {
      pushAirport(ch.code);
    }
  }

  // Chain multi-leg routes if leg1 ends where leg2 starts (e.g. CCJ-MCT + MCT-DMM -> CCJ-MCT-DMM)
  if (routeLegs.length >= 2) {
    let chained = routeLegs[0].split("-");
    let wasTransit = false;
    for (let li = 1; li < routeLegs.length; li++) {
      const nextParts = routeLegs[li].split("-");
      if (chained[chained.length - 1] === nextParts[0] && nextParts[nextParts.length - 1] !== chained[0]) {
        chained = [...chained, ...nextParts.slice(1)];
        wasTransit = true;
      }
    }
    if (wasTransit) {
      result.sector = chained.join("-");
    }
  }

  // Ordered unique airports for multi-leg transit reconstruction (e.g. ["CCJ","DMM","JED","DMM"] -> ["CCJ","DMM","JED"])
  const orderedUniqueAirports: string[] = [];
  for (const ap of detectedAirports) {
    if (!orderedUniqueAirports.includes(ap)) orderedUniqueAirports.push(ap);
  }

  const legAirportsCount = new Set(routeLegs.flatMap((l) => l.split("-"))).size;
  if (!result.sector && routeLegs.length > 0 && orderedUniqueAirports.length <= legAirportsCount) {
    if (routeLegs.length >= 2) {
      result.sector = routeLegs[0];
      if (routeLegs[1] !== routeLegs[0]) result.returnSector = routeLegs[1];
    } else {
      result.sector = routeLegs[0];
    }
  } else if (!result.sector && detectedAirports.length >= 2) {
    const isRoundTripBack = detectedAirports.length >= 3 && detectedAirports[detectedAirports.length - 1] === detectedAirports[0];
    if (isRoundTripBack && orderedUniqueAirports.length === 2) {
      result.sector = `${orderedUniqueAirports[0]}-${orderedUniqueAirports[1]}`;
      result.returnSector = `${orderedUniqueAirports[1]}-${orderedUniqueAirports[0]}`;
    } else if (orderedUniqueAirports.length >= 2 && orderedUniqueAirports.length <= 4 && !isRoundTripBack) {
      result.sector = orderedUniqueAirports.join("-");
    } else {
      result.sector = `${detectedAirports[0]}-${detectedAirports[1]}`;
    }
  }

  if (flightMatches.length > 0) {
    if (flightMatches.length > 1 && !result.returnSector) {
      result.flightNo = flightMatches.slice(0, 2).join(" / ");
    } else {
      result.flightNo = flightMatches[0];
    }
  }

  // Infer Travel Type (Domestic vs International)
  if (detectedAirports.length >= 2) {
    const anyInternational = detectedAirports.some((c) => INTERNATIONAL_AIRPORTS.has(c) || !DOMESTIC_INDIA_AIRPORTS.has(c));
    result.travelType = anyInternational ? "International" : "Domestic";
  } else if (/\binternational\b/i.test(text) && !/\bdomestic\b/i.test(text)) {
    result.travelType = "International";
  } else if (/\bdomestic\b/i.test(text) && !/\binternational\b/i.test(text)) {
    result.travelType = "Domestic";
  }

  // 4. Dates (Travel Date, Return Date, Issue Date)
  const dateTokenRegex =
    /\b(?:\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\s\-,.]+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[\s\-,.]+\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[\s\-]+\d{1,2}[\s,]+\d{2,4})\b/gi;

  const isMetadataLine = (line: string) =>
    /(?:itinerary\s+generated|generated\s+on|booked\s+on|date\s+of\s+booking|booking\s+date|issued\s+on|date\s+of\s+issue|printed\s+on|call\s+cent(?:re|er)|helpline|tollfree|chat\s+with|\(utc\)|\(gmt\)|web\s*check[-\s]*in|check[-\s]*in\s*\/\s*bag\s*drop|bag\s*drop\s*closes)/i.test(
      line
    );

  const isIssueLabel = (line: string) =>
    /\b(?:issue\s*date|issued\s*(?:on|date)?|date\s*of\s*(?:issue|booking)|booked\s*(?:on|date)|booking\s*date|generated\s*on|printed\s*on)\b/i.test(
      line
    );

  const flightBoundaryIdx = lines.findIndex((l) =>
    /\b(?:FLIGHT\s*DETAILS|TRAVEL\s*DETAILS|Travel\s*Itinerary|DEPARTURE:|Depart\s+Arrive)\b/i.test(l)
  );

  const prioritizedTravelDates: string[] = [];
  const fallbackTravelDates: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const matches = line.match(dateTokenRegex) || [];
    if (matches.length === 0) continue;

    const prevLine = i > 0 ? lines[i - 1] : "";
    const prevHadIssueHeaderOnly = isIssueLabel(prevLine) && !(prevLine.match(dateTokenRegex) || []).length;

    for (const rawDt of matches) {
      const iso = parseDateToken(rawDt);
      if (!iso) continue;
      if (/\b(?:dob|birth|passport\s*exp|expiry|valid\s*until)\b/i.test(line)) {
        continue;
      }

      if ((isIssueLabel(line) || prevHadIssueHeaderOnly) && !/\b(?:travel\s*date|depart(?:ure)?|onward|journey)\b/i.test(line)) {
        if (!result.issueDate) result.issueDate = iso;
      } else if (/\b(?:return|inbound)\b/i.test(line) && !/\b(?:travel|outbound|non-refundable|refundable)\b/i.test(line)) {
        if (!result.returnDate) result.returnDate = iso;
      } else {
        const isFlightLine =
          i >= (flightBoundaryIdx >= 0 ? flightBoundaryIdx : 0) ||
          /\b(?:depart|arrive|departure|arrival|travel\s*date|onward)\b/i.test(line) ||
          new RegExp(`\\b(${AIRLINE_CODES})(?:\\s*[-–—]\\s*|\\s+)?\\d{2,4}\\b`, "i").test(line);

        // Skip short browser print footer timestamps like "5/25/26, 12:25 PM"
        if (/^\d{1,2}\/\d{1,2}\/\d{2},\s*\d{1,2}:\d{2}\s*(?:AM|PM)/i.test(line)) continue;

        if (isFlightLine) {
          if (!prioritizedTravelDates.includes(iso)) prioritizedTravelDates.push(iso);
        } else {
          if (!fallbackTravelDates.includes(iso)) fallbackTravelDates.push(iso);
        }
      }
    }
  }

  const allTravelDates = prioritizedTravelDates.length > 0 ? prioritizedTravelDates : fallbackTravelDates;
  if (allTravelDates.length > 0) {
    result.travelDate = allTravelDates[0];
    if (!result.returnDate && result.returnSector && allTravelDates.length > 1) {
      const later = allTravelDates.find((d) => d > result.travelDate!);
      if (later) result.returnDate = later;
    }
  }

  // 5. Departure & Arrival Times
  // Strip metadata/print-timestamp lines, transit layover durations, duration/stops strings, and check-in cutoffs
  const cleanTimeLines = lines
    .filter((l) => !isMetadataLine(l) && !/^\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}:\d{2}\s*(?:AM|PM)?/i.test(l) && !/\bTRANSIT\s+IN\b/i.test(l))
    .map((l) =>
      l
        .replace(/\b\d{1,2}:\d{2}\s*\/\s*(?:Non[-\s]?Stop|\d+\s*Stops?)\b/gi, " ")
        .replace(/(?:Duration(?:\/Stops)?|Travel\s*Time)\s*[:\-]?\s*\d{1,2}:\d{2}\b/gi, " ")
        .replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, " ")
        .replace(/(?:Check-?in|Bag\s*Drop)[^\n:]{0,25}:\s*\d{1,2}:\d{2}(?:\s*(?:hrs?|AM|PM))?/gi, " ")
    );
  const nonMetadataText = cleanTimeLines.join("\n");

  // 5a. Collect clean HH:mm tokens & duration-bridged flight time pairs (allow spaces after colon e.g. "04: 05")
  const allCleanTimes = (nonMetadataText.match(/(?:\b\d{1,2}:\s?\d{2}(?:\s*[AP]M)?|\b(?:[01]\d|2[0-3])\.\s?[0-5]\d)\b/gi) || [])
    .map((t) => normalizeTime24(t))
    .filter((t): t is string => Boolean(t));

  const isMultiLegTransit =
    !result.returnSector &&
    !result.returnDate &&
    (flightMatches.length > 1 || (result.sector ? result.sector.split("-").length >= 3 : false));

  const toMins = (t: string) => {
    const [hh, mm] = t.split(":").map(Number);
    return hh * 60 + mm;
  };

  if (isMultiLegTransit && allCleanTimes.length >= 3) {
    // Connecting transit trip: take origin departure (first time) and destination arrival (last time, accounting for Y-order inversions vs last leg duration)
    result.departureTime = allCleanTimes[0];
    const lastDurMatches = Array.from(nonMetadataText.matchAll(/\b(\d{1,2})\s*(?:h|hr|hrs)\s*(?:(\d{1,2})\s*(?:m|min|mins))?\b/gi));
    const lastDur = lastDurMatches[lastDurMatches.length - 1];
    const durMins = lastDur ? Number(lastDur[1]) * 60 + Number(lastDur[2] || 0) : null;
    const tA = allCleanTimes[allCleanTimes.length - 2];
    const tB = allCleanTimes[allCleanTimes.length - 1];
    if (
      allCleanTimes.length >= 4 &&
      durMins &&
      Math.abs(((toMins(tA) - toMins(tB) + 1440) % 1440) - durMins) <= 20 &&
      Math.abs(((toMins(tB) - toMins(tA) + 1440) % 1440) - durMins) > 40
    ) {
      result.arrivalTime = tA;
    } else {
      result.arrivalTime = tB;
    }
  } else {
    const durationPairRegex = /\b(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)\b[\s\S]{0,200}?\b(\d{1,2})\s*(?:h|hr|hrs)\s*(\d{1,2})?\s*(?:m|min|mins)?\b[\s\S]{0,200}?\b(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)\b/gi;
    const dm = durationPairRegex.exec(nonMetadataText);
    if (dm) {
      const dep = normalizeTime24(dm[1]);
      const arr = normalizeTime24(dm[4]);
      if (dep) result.departureTime = dep;
      if (arr) result.arrivalTime = arr;
    }
  }

  // 5b. Labeled Departure / Arrival times
  if (!result.departureTime || !result.arrivalTime) {
    const depMatches = Array.from(
      nonMetadataText.matchAll(/(?:Dep(?:arture)?|Dept|Depart(?:s|ing)?)\s*(?:Time)?\s*[:\-–]?\s*(?:\d{1,2}[-\s]+[A-Za-z]{3,9}[-\s]+\d{2,4}\s+)?(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)/gi)
    )
      .map((m) => normalizeTime24(m[1]))
      .filter((t): t is string => Boolean(t));

    const arrMatches = Array.from(
      nonMetadataText.matchAll(/(?:Arr(?:ival|ivel)?|Arrive(?:s|ing)?)\s*(?:Time)?\s*[:\-–]?\s*(?:\d{1,2}[-\s]+[A-Za-z]{3,9}[-\s]+\d{2,4}\s+)?(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)/gi)
    )
      .map((m) => normalizeTime24(m[1]))
      .filter((t): t is string => Boolean(t));

    if (!result.departureTime && depMatches.length > 0) result.departureTime = depMatches[0];
    if (!result.arrivalTime && arrMatches.length > 0) {
      result.arrivalTime = !result.returnSector && arrMatches.length > 1
        ? arrMatches[arrMatches.length - 1]
        : arrMatches[0];
    }
  }

  // 5c. Time range e.g. "14:50 - 22:00"
  if (!result.departureTime || !result.arrivalTime) {
    const timeRange = nonMetadataText.match(/\b(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)\s*(?:hrs?)?\s*[-–—→to]+\s*(\d{1,2}[:.]\s?\d{2}(?:\s*[AP]M)?)/i);
    if (timeRange) {
      if (!result.departureTime) result.departureTime = normalizeTime24(timeRange[1]) || undefined;
      if (!result.arrivalTime) result.arrivalTime = normalizeTime24(timeRange[2]) || undefined;
    }
  }

  // 5d. Fallback: remaining HH:mm tokens strictly from cleaned flight text (supporting "04: 05" and OCR "09.45")
  if (!result.departureTime || !result.arrivalTime) {
    const allTimes = nonMetadataText.match(/(?:\b\d{1,2}:\s?\d{2}(?:\s*[AP]M)?|\b(?:[01]\d|2[0-3])\.\s?[0-5]\d)\b/gi) || [];
    const normalizedTimes = allTimes
      .map((t) => normalizeTime24(t))
      .filter((t): t is string => Boolean(t));
    if (!result.departureTime && normalizedTimes.length > 0) {
      result.departureTime = normalizedTimes[0];
    }
    if (!result.arrivalTime && normalizedTimes.length > 1) {
      if (!result.returnSector && flightMatches.length > 1 && normalizedTimes.length >= 4) {
        const lastDurMatches = Array.from(nonMetadataText.matchAll(/\b(\d{1,2})\s*(?:h|hr|hrs)\s*(?:(\d{1,2})\s*(?:m|min|mins))?\b/gi));
        const lastDur = lastDurMatches[lastDurMatches.length - 1];
        const durMins = lastDur ? Number(lastDur[1]) * 60 + Number(lastDur[2] || 0) : null;
        const tA = normalizedTimes[normalizedTimes.length - 2];
        const tB = normalizedTimes[normalizedTimes.length - 1];
        const toMins = (t: string) => {
          const [hh, mm] = t.split(":").map(Number);
          return hh * 60 + mm;
        };
        if (durMins && Math.abs(((toMins(tA) - toMins(tB) + 1440) % 1440) - durMins) <= 20 && Math.abs(((toMins(tB) - toMins(tA) + 1440) % 1440) - durMins) > 40) {
          result.arrivalTime = tA;
        } else {
          result.arrivalTime = tB;
        }
      } else {
        const nextDistinct = normalizedTimes.find((t) => t !== result.departureTime);
        if (nextDistinct) result.arrivalTime = nextDistinct;
      }
    }
  }

  // 6. Baggage Allowance (skip < 12 kg cabin/hand baggage weights, detect split table cells without altering lines)
  const cleanBagLines = pipeLines.filter((l) => !isMetadataLine(l));
  const bagSearchText = cleanBagLines.join("\n").replace(/(\d{2})\s*[\n|]+\s*(kg|kgs)\b/gi, "$1 $2");
  const bagPatterns = [
    /(?:Check[-\s]?in\s*Baggage(?:\s*Onward)?|Checked\s*Baggage|Baggage(?:\s*Allowance)?)\s*[:\-\n]?\s*((?:\d+\s*(?:piece|pieces|pcs|pc)\s*(?:[-–×x*=·]\s*)?)?(?:(?:\d+\s*[x*]\s*)?(?:1[2-9]|[2-6]\d)\s*kg[a-z]*(?:\s*\([^)]+\)|\s*\d+\s*Piece)?|\d+\s*(?:piece|pieces|pcs|pc)\s*(?:\([^)]+\)|[*×x]\s*\d+\s*(?:kg|bag)s?)?))/i,
    /\b(\d+\s*(?:piece|pieces|pcs|pc)\s*(?:[-–×x*=·]\s*)?(?:1[2-9]|[2-6]\d)\s*kgs?|(?:1[2-9]|[2-6]\d)\s*kg[a-z]*(?:\s*\([^)]+\)|\s*1\s*Piece)?(?=\s*(?:check[-\s]?in|checked|\(|1\s*Piece|$|\n|\s)))/i,
    /\b(\d+\s*[x*]\s*(?:1[2-9]|[2-6]\d)\s*kg|\b(?:1[2-9]|[2-6]\d)\s*kgs?\b|\d+\s*(?:piece|pieces|pcs|pc)\s*(?:\([^)]+\))?)\b/i,
    /\b(?:Baggage(?:'?s)?|Free)\s*[:\-\n|]?\s*(\d+\s*Pieces?)\b/i,
  ];
  for (const bp of bagPatterns) {
    const bm = bagSearchText.match(bp);
    if (bm && bm[1]) {
      const cleanBag = bm[1].replace(/^[+\s:,-]+/, "").trim();
      // Reject small weights like "7 kg" or "07 kg"
      const kgCheck = cleanBag.match(/(?:^|\D)(\d{1,2})\s*kgs?\b/i);
      if (kgCheck && parseInt(kgCheck[1], 10) < 12 && !/\d+\s*(?:piece|pcs|pc)/i.test(cleanBag)) {
        continue;
      }
      result.baggage = cleanBag;
      break;
    }
  }
  // Fallback for split table cells (e.g. Qatar Airways PDF: "| 25" in row i and "| Kg" in row i+2)
  if (!result.baggage) {
    for (let i = 0; i < cleanBagLines.length; i++) {
      const numCell = cleanBagLines[i]
        .split("|")
        .map((c) => c.trim())
        .find((c) => /^(1[5-9]|[2-5]\d)$/.test(c));
      if (!numCell) continue;
      for (let j = i + 1; j <= Math.min(i + 2, cleanBagLines.length - 1); j++) {
        const hasKgCell = cleanBagLines[j]
          .split("|")
          .some((c) => /^kgs?$/i.test(c.trim()));
        if (hasKgCell) {
          result.baggage = `${numCell} Kg`;
          break;
        }
      }
      if (result.baggage) break;
    }
  }

  // 7. Other Services (OKTB, Air Suvida, etc.)
  if (/\bOKTB\b/i.test(text)) {
    result.otherService = "OKTB MSG";
  } else if (/\bAIR\s*SUVIDA\b/i.test(text)) {
    result.otherService = "AIR SUVIDA";
  }

  // 8. Portal / Airline / Supplier
  const portalHints: Array<[RegExp, string]> = [
    [/\bal\s*hind|alhind/i, "ALHIND"],
    [/\bal\s*rayan|alrayan/i, "AL RAYAN"],
    [/\bakbar/i, "AKBAR"],
    [/\briya\s*travel/i, "RIYA"],
    [/\bair\s*india\s*express|airindia\s*express\b/i, "AIR INDIA EXPRESS"],
    [/\bindigo|goindigo\b/i, "INDIGO"],
    [/\bakasa\s*air\b/i, "AKASA AIR"],
    [/\bair\s*arabia|airarabia\b/i, "AIR ARABIA"],
    [/\bflynas\b/i, "FLYNAS"],
    [/\bqatar\s*airways\b/i, "QATAR AIRWAYS"],
    [/\bsaudia\b/i, "SAUDIA"],
    [/\bemirates\b/i, "EMIRATES"],
    [/\bsalam\s*air\b/i, "SALAM AIR"],
    [/\bgalileo\b/i, "GALILEO"],
    [/\bamadeus\b/i, "AMADEUS"],
  ];
  for (const [pat, name] of portalHints) {
    if (pat.test(text)) {
      result.portal = name;
      break;
    }
  }

  // Fallback Portal inference from Airline Code if PDF logo was an image (e.g. Akasa Air QP, IndiGo 6E, SalamAir OV)
  if (!result.portal && result.flightNo) {
    const prefix = result.flightNo.split("-")[0];
    const codePortalMap: Record<string, string> = {
      QP: "AKASA AIR",
      "6E": "INDIGO",
      IX: "AIR INDIA EXPRESS",
      XY: "FLYNAS",
      QR: "QATAR AIRWAYS",
      SV: "SAUDIA",
      G9: "AIR ARABIA",
      OV: "SALAM AIR",
      EK: "EMIRATES",
      EY: "ETIHAD",
      WY: "OMAN AIR",
    };
    if (codePortalMap[prefix]) result.portal = codePortalMap[prefix];
  }

  // 9. Passenger Names & Pax Count (column-aware, case-sensitive title match to avoid prose words like "miss")
  const skipPassengerLine = (line: string) =>
    /(?:additional\s+information|rules\s+and\s+regulations|terms\s+and\s+conditions|responsible\s+for\s+any|you\s+miss\s+any|carry\s+a\s+valid|reconfirm|call\s+cent(?:re|er)|check-?in\s+(?:starts|closes|counters?|online)|power\s+banks|important\s+note|arrive\s+at\s+the\s+airport)/i.test(
      line
    );

  const sectionNames: string[] = [];
  const generalNames: string[] = [];
  let inPassengerSection = false;

  for (let i = 0; i < pipeLines.length; i++) {
    const rawPipeLine = pipeLines[i];
    if (
      /\b(?:PASSENGER\s*INFORMATION|PASSENGER\s*DETAILS|Passenger\s*Details|Passenger\s*Name)\b/i.test(rawPipeLine) ||
      (/\bPASSENGER\b/i.test(rawPipeLine) && /\b(?:BAGGAGE|SEAT|MEAL|OTHER)\b/i.test(rawPipeLine))
    ) {
      inPassengerSection = true;
      continue;
    } else if (/\b(?:FLIGHT\s*DETAILS|TRAVEL\s*DETAILS|Additional\s*Information|Rules\s+and\s+Regulations|Special\s+Service\s+Request|Important\s+Note|TRANSIT|DEPARTURE:|Booking\s+Reference|LIGHT\s+FARE|MUSCAT\s+TO|KOZHIKODE\s+TO)\b/i.test(rawPipeLine)) {
      inPassengerSection = false;
    }

    if (skipPassengerLine(rawPipeLine)) continue;

    // Scan each pipe-separated table cell independently so Saudia column 4 ("Mr. Mujeeb...") matches without merging columns
    const cells = rawPipeLine.split("|").map((c) => c.trim()).filter(Boolean);
    for (let colIdx = 0; colIdx < cells.length; colIdx++) {
      const cleanedCell = cells[colIdx].replace(/\s+(?:E-?Ticket|Ticket\s*No|Seat|Cabin|Baggage|PNR)\b.*$/i, "").trim();

      // Case-sensitive title match so lowercase English words like "miss any" never match!
      const titleMatch = cleanedCell.match(/(?:^|[\s:•,])(?:MR|MRS|MS|MISS|MSTR|MASTER|DR|Mr|Mrs|Ms|Miss|Mstr|Master|Dr)\.?\s+([A-Za-z][A-Za-z\s.]{2,45})/);
      if (titleMatch) {
        let rawFull = titleMatch[1]
          .split(/\b(?:Adult|Child|Infant|Male|Female|CCJ|JED|COK|KWI|DXB|DOH|DMM|BLR|FRA|SHJ|Non-Stop)\b/i)[0]
          .trim();

        // Check next line's matching first column if it is a wrapped uppercase surname (e.g. KACHARAKKUNNAN, SREERAMAVILASAM)
        if (colIdx === 0 && i + 1 < pipeLines.length) {
          const nextFirstCol = pipeLines[i + 1].split("|")[0].trim();
          if (
            nextFirstCol &&
            /^[A-Z][A-Z\s]{2,30}$/.test(nextFirstCol) &&
            !ALL_KNOWN_AIRPORTS.has(nextFirstCol) &&
            !/\b(KWI|CCJ|DXB|DOH|VALUE|LITE|SEAT|NAME|ONWARD|FARE|CONFIRMED|DIRECT|CABIN|BAGGAGE|TOTAL|TRANSIT|IMPORTANT|PASSENGER|E-TICKET|HAND)\b/i.test(nextFirstCol)
          ) {
            rawFull = `${rawFull} ${nextFirstCol}`;
          }
        }

        const cleaned = cleanPassengerName(rawFull);
        if (cleaned.length >= 3 && !NON_PNR_WORDS.has(cleaned.toUpperCase())) {
          const isHeaderFor = /^\s*for\s+(?:Mr|Mrs|Ms)/i.test(cleanedCell);
          const target = inPassengerSection && !isHeaderFor ? sectionNames : generalNames;
          if (!target.some((n) => n.toLowerCase() === cleaned.toLowerCase())) {
            target.push(cleaned);
          }
        }
      } else if (inPassengerSection && colIdx === 0) {
        // Capture title-less passenger names inside PASSENGER section (both ALL-CAPS e.g. "ANNAMMA SIMON" and Title Case e.g. "Alavi Kutty Malayan")
        // Trim any trailing OCR column noise like "5kg Hand baggage...", "1 piece...", "Counter Check-in"
        const leftNameOnly = cleanedCell
          .split(/\b(?:\d+\s*(?:kg|kgs|piece|pieces|pcs|pc|pek|pece|place)|[A-Za-z0-9]*kg\b|Sk?\s+Hand|Hand\s*bag(?:gage|g|p)|Cabin|Counter|Check[-\s]?in|Under\s*seat|PASSENGER|BAGGAGE|SEAT|MEAL|OTHER|Light\s*Fare|Confirmed|Corporate)\b/i)[0]
          .trim();

        if (
          /^[A-Za-z][A-Za-z\s.]{3,42}$/.test(leftNameOnly) &&
          leftNameOnly.includes(" ") &&
          !/\b(?:PASSENGER|DETAILS|INFORMATION|CORPORATE|CONFIRMED|SEGMENT|ECONOMY|VALUE|SEAT|CABIN|BAGGAGE|STATUS|GENDER|TICKET|MEAL|LOUNGE|PRIORITY|EXCESS|HAND|CHECKIN|COUNTER|LIGHT|FARE|HAND\s*BAGGAGE|UNDER\s*SEAT|ARRIVAL|DEPARTURE)\b/i.test(leftNameOnly)
        ) {
          let fullName = leftNameOnly;
          // Check next line for wrapped surname (e.g. "Alavi Kutty Malayan" + "\nAssainar")
          if (i + 1 < pipeLines.length) {
            const nextLeft = pipeLines[i + 1]
              .split("|")[0]
              .split(/\b(?:\d+\s*(?:kg|kgs|piece|pieces|pcs|pc|pek|pece|place)|Hand|Cabin|Counter|Check[-\s]?in|Under\s*seat)\b/i)[0]
              .trim();
            if (
              nextLeft &&
              /^[A-Z][a-zA-Z]{2,25}(?:\s+[A-Z][a-zA-Z]{2,25})?$/.test(nextLeft) &&
              !ALL_KNOWN_AIRPORTS.has(nextLeft.toUpperCase()) &&
              !/\b(?:PASSENGER|DETAILS|INFORMATION|CORPORATE|CONFIRMED|SEGMENT|ECONOMY|VALUE|SEAT|CABIN|BAGGAGE|STATUS|GENDER|TICKET|MEAL|LOUNGE|PRIORITY|EXCESS|HAND|CHECKIN|COUNTER|LIGHT|FARE|MUSCAT|KOZHIKODE|DAMMAM|TO|STOP|HRS|MINS)\b/i.test(nextLeft)
            ) {
              fullName = `${fullName} ${nextLeft}`;
            }
          }
          const cleaned = cleanPassengerName(fullName);
          if (cleaned.length >= 4 && !sectionNames.some((n) => n.toLowerCase() === cleaned.toLowerCase())) {
            sectionNames.push(cleaned);
          }
        }
      }
    }
  }

  // Prefer names from Passenger Information/Details section when available
  const foundNames = sectionNames.length > 0 ? sectionNames : generalNames;

  if (foundNames.length === 0) {
    const labeledName = text.match(/(?:Passenger\s*(?:Name|Names)?|Travell?er\s*(?:Name|Names)?|Guest\s*Name|Name\s*of\s*Passenger)\s*[:\-]\s*([A-Za-z][A-Za-z\s.,]{2,55})/i);
    if (labeledName && !/\b(?:BAGGAGE|SEAT|MEAL|OTHER)\b/i.test(labeledName[1])) {
      const firstLine = labeledName[1].split("\n")[0];
      const cleaned = cleanPassengerName(firstLine);
      if (cleaned.length >= 3) foundNames.push(cleaned);
    }
  }

  if (foundNames.length > 0) {
    result.passengerNames = foundNames.join(", ");
    result.passengerCount = foundNames.length;
    result.primaryLeadName = foundNames[0];
  } else {
    const paxMatch = text.match(/(\d+)\s*(?:Pax|Passengers?|Adults?)\b/i);
    if (paxMatch) {
      result.passengerCount = Math.max(1, parseInt(paxMatch[1], 10));
    }
  }

  // 10. Phone, Email, Passport No, Total Amount (skip airline helpline, PIN, ticket/booking numbers)
  const cleanPhoneText = lines
    .filter((l) => !/(?:call\s*cent(?:re|er)|chat\s+with|helpline|support|tollfree|080-|pin\s+\d|e-?ticket|emd\s*no)/i.test(l))
    .join("\n")
    .replace(/\b[A-Z0-9]{5,8}-\d{6,}\b/g, " ");

  const labeledPhoneMatch = cleanPhoneText.match(/(?:Phone|Mobile|Mob|Contact|Tel)\s*(?:No\.?)?\s*[:\-]?\s*(\+?\d{8,14})\b/i);
  if (labeledPhoneMatch) {
    result.phone = labeledPhoneMatch[1];
  } else {
    const mobileMatch = cleanPhoneText.match(/(?:\+91[-\s]?|\+?\d{1,3}[-\s])?\b([6-9]\d{9})\b/);
    if (mobileMatch) {
      const digits = mobileMatch[0].replace(/[^\d+]/g, "");
      if (digits.length >= 10 && digits.length <= 14) {
        result.phone = digits;
      }
    }
  }

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    result.email = emailMatch[0];
  }

  const ppMatch = text.match(/(?:Passport\s*(?:No|Number|#)?)\s*[:\-]?\s*([A-Z0-9]{6,12})\b/i);
  if (ppMatch && /\d/.test(ppMatch[1])) {
    result.passportNo = ppMatch[1].toUpperCase();
  }

  const fareMatch = text.match(/(?:Grand\s*Total|Total\s*(?:Fare|Amount|Price)|Net\s*Fare)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (fareMatch) {
    const amt = parseFloat(fareMatch[1].replace(/,/g, ""));
    if (!isNaN(amt) && amt > 0) result.totalAmount = amt;
  }

  // 11. Match against Existing Customers
  if (customers.length > 0) {
    const cleanPhoneDigits = result.phone?.replace(/[^\d]/g, "");
    if (cleanPhoneDigits && cleanPhoneDigits.length >= 8) {
      const byPhone = customers.find((c) => c.phone.replace(/[^\d]/g, "").endsWith(cleanPhoneDigits.slice(-8)));
      if (byPhone) {
        result.matchedCustomerId = byPhone.id;
        result.matchedCustomerName = byPhone.name;
      }
    }

    if (!result.matchedCustomerId && result.primaryLeadName) {
      const leadTokens = result.primaryLeadName.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
      let bestCust: Customer | null = null;
      let bestScore = 0;

      for (const c of customers) {
        const custLower = c.name.toLowerCase();
        if (custLower === result.primaryLeadName.toLowerCase()) {
          bestCust = c;
          bestScore = 999;
          break;
        }
        const custTokens = custLower.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
        const matches = leadTokens.filter((t) => custTokens.includes(t)).length;
        if (matches >= 2 || (leadTokens.length === 1 && matches === 1 && custTokens.length === 1)) {
          if (matches > bestScore) {
            bestScore = matches;
            bestCust = c;
          }
        }
      }

      if (bestCust) {
        result.matchedCustomerId = bestCust.id;
        result.matchedCustomerName = bestCust.name;
      }
    }
  }

  return result;
}

export function mapParsedTicketToCustomFields(
  parsed: ParsedTicketResult,
  serviceConfig: ServiceFieldDefinition
): Record<string, string> {
  const mapped: Record<string, string> = {};
  const fields = serviceConfig.customFields || [];

  for (const fld of fields) {
    const low = fld.name.toLowerCase();
    let val = "";

    if (low.includes("travel type") || low.includes("type of travel") || (low.includes("travel") && low.includes("type")) || low.includes("flight type") || low.includes("trip type") || low.includes("journey type")) {
      val = parsed.travelType || "";
    } else if (low.includes("baggage") || low.includes("luggage")) {
      val = parsed.baggage || "";
    } else if (low.includes("other service") || low.includes("extra service") || low.includes("addon")) {
      val = parsed.otherService || "";
    } else if (low.includes("portal") || low.includes("supplier") || low.includes("issued from") || low.includes("booked from")) {
      val = parsed.portal || "";
    } else if (low.includes("return") && (low.includes("sector") || low.includes("route") || low.includes("from"))) {
      val = parsed.returnSector || "";
    } else if (low.includes("return") || low.includes("check-out") || low.includes("end date")) {
      val = parsed.returnDate || "";
    } else if (low.includes("sector") || low.includes("route") || low.includes("destination")) {
      val = parsed.sector || "";
    } else if (low.includes("pnr") || low.includes("booking ref") || low.includes("reservation") || low.includes("reference") || low.includes("confirmation") || low.includes("arn") || low.includes("file")) {
      val = parsed.pnr || "";
    } else if (low.includes("flight no") || low.includes("flight number") || low.includes("train no") || low.includes("bus no") || (low.includes("flight") && (low.includes("no") || low.includes("number")))) {
      val = parsed.flightNo || "";
    } else if (low.includes("passport")) {
      val = parsed.passportNo || "";
    } else if (fld.type === "time" && (low.includes("arr") || low.includes("arriv"))) {
      val = parsed.arrivalTime ? formatFlightTrainTime(parsed.arrivalTime) : "";
    } else if (fld.type === "time" && (low.includes("dep") || low.includes("departure"))) {
      val = parsed.departureTime ? formatFlightTrainTime(parsed.departureTime) : "";
    } else if (fld.type === "time") {
      val = parsed.departureTime ? formatFlightTrainTime(parsed.departureTime) : "";
    } else if (fld.type === "date" && (low.includes("issue") || low.includes("issued")) && !low.includes("dispatch")) {
      val = parsed.issueDate || "";
    } else if (fld.type === "date" && !low.includes("expiry") && !low.includes("submission")) {
      val = parsed.travelDate || "";
    }

    if (!val) continue;

    if (fld.type === "select" && fld.options && fld.options.length > 0) {
      const matchedOpt = matchDropdownOption(val, fld.options);
      if (matchedOpt) mapped[fld.name] = matchedOpt;
    } else {
      mapped[fld.name] = val;
    }
  }

  return mapped;
}
