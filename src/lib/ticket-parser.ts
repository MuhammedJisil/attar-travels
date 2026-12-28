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
  "FLIGHT", "STATUS", "TICKET", "TRAVEL", "REPORT", "ISSUED", "CONFIR", "ADULTS",
  "DIRECT", "RETURN", "SINGLE", "BAGGAG", "AMOUNT", "OFFICE", "CENTRE", "CENTER",
  "ONLINE", "BOOKED", "PORTAL", "NUMBER", "MOBILE", "TOTALS", "INDIAN", "FEMALE",
  "INFANT", "CABIN1", "CHECKS", "SELECT", "AIRPRT", "DEPART", "ARRIVE", "ARRIVL",
  "SECTOR", "ROUTES", "PASSEN", "RECORD", "BOOKIN", "DETAIL", "ALHIND", "AKBARS",
  "INDIGO", "SAUDIA", "EMIRAT", "ARABIA", "EXPRES", "FLYNAS", "NOTICE", "CANCEL",
  "REFUND", "BEFORE", "PLEASE", "IMPORT", "VERIFY", "ORIGIN", "CHANGE", "CHARGS",
  "WEIGHT", "PIECES", "ALLOWE", "TERMIN", "NONSTO", "DOMEST", "INTERN", "CALICU",
  "JEDDAH", "RESERV", "REFERE", "ECONOM", "LOUNGE", "PRIORI", "ETICKT",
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
  const match = s.match(/(\d{1,2})[:.](\d{2})/);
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

  // Normalize common OCR spacing/artifacts
  const text = rawText
    .replace(/\r\n/g, "\n")
    .replace(/[|]/g, " ")
    .replace(/\u00A0/g, " ");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. PNR / Booking Reference / Reservation Number
  const pnrLabelPatterns = [
    /(?:Airline\s*PNR|GDS\s*PNR|Booking\s*(?:Ref(?:erence)?(?:\s*(?:No|Number|Code|#))?|ID|Code)|Reservation\s*(?:No|Number|Code|Ref|#)|Confirmation\s*(?:No|Number|Code|#)|Record\s*Locator|PNR(?:\s*(?:No|Number|Code|Ref))?)\s*[:\-–#]?\s*([A-Z0-9]{5,10})\b/gi,
    /(?:PNR|Booking\s*Ref(?:erence)?(?:\s*(?:No|Number))?|Reservation\s*(?:No|Number)|Confirmation\s*(?:No|Number))\s*[\n\r]+\s*([A-Z0-9]{5,10})\b/gi,
  ];

  for (const pat of pnrLabelPatterns) {
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      const cand = m[1].toUpperCase().trim();
      if (!NON_PNR_WORDS.has(cand) && cand.length >= 5) {
        result.pnr = cand;
        break;
      }
    }
    if (result.pnr) break;
  }

  // Fallback standalone 6-char alphanumeric PNR (must contain both letter & digit)
  if (!result.pnr) {
    const standalone = text.match(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}\b/g);
    if (standalone) {
      const valid = standalone.find((c) => !NON_PNR_WORDS.has(c) && !/^\d{6}$/.test(c));
      if (valid) result.pnr = valid;
    }
  }

  // 2. Flight Number
  const fltRegex = new RegExp(`\\b(${AIRLINE_CODES})[-\\s]?(\\d{2,4})\\b`, "gi");
  const flightMatches: string[] = [];
  let fm: RegExpExecArray | null;
  while ((fm = fltRegex.exec(text)) !== null) {
    const code = fm[1].toUpperCase();
    const num = fm[2];
    if (num.length === 4 && (num.startsWith("20") || num.startsWith("19"))) continue;
    const formatted = `${code}-${num}`;
    if (!flightMatches.includes(formatted)) flightMatches.push(formatted);
  }
  if (flightMatches.length === 0) {
    const explicitFlt = text.match(/(?:Flight(?:\s*(?:No|Number|#))?)\s*[:\-]?\s*([A-Z0-9]{2})\s*[-\s]?\s*(\d{2,4})\b/i);
    if (explicitFlt) {
      flightMatches.push(`${explicitFlt[1].toUpperCase()}-${explicitFlt[2]}`);
    }
  }
  if (flightMatches.length > 0) {
    result.flightNo = flightMatches[0];
  }

  // 3. Sector / Route & Airports
  const detectedAirports: string[] = [];
  const pushAirport = (code: string) => {
    const up = code.toUpperCase();
    if (ALL_KNOWN_AIRPORTS.has(up)) {
      detectedAirports.push(up);
    }
  };

  // Explicit route pattern like "CCJ - DXB", "MED-RUH-CCJ", "COK to AUH"
  const explicitRouteRegex = /\b([A-Z]{3})\s*(?:[-–—→/>]+|\bto\b)\s*([A-Z]{3})(?:\s*(?:[-–—→/>]+|\bto\b)\s*([A-Z]{3}))?\b/g;
  const routeLegs: string[] = [];
  let rm: RegExpExecArray | null;
  while ((rm = explicitRouteRegex.exec(text)) !== null) {
    const codes = [rm[1], rm[2], rm[3]].filter(Boolean).map((c) => c.toUpperCase());
    if (codes.every((c) => ALL_KNOWN_AIRPORTS.has(c))) {
      const leg = codes.join("-");
      if (!routeLegs.includes(leg)) routeLegs.push(leg);
      codes.forEach(pushAirport);
    }
  }

  // Also scan ordered occurrences of known airport codes across text (e.g. "Calicut (CCJ) ... Dubai (DXB)")
  const tokenCodes = text.match(/\b[A-Z]{3}\b/g) || [];
  for (const tc of tokenCodes) {
    if (ALL_KNOWN_AIRPORTS.has(tc)) {
      if (detectedAirports[detectedAirports.length - 1] !== tc) {
        detectedAirports.push(tc);
      }
    }
  }

  // City names fallback if fewer than 2 codes found
  if (detectedAirports.length < 2) {
    const cityHits: Array<{ idx: number; code: string }> = [];
    for (const [pat, code] of CITY_TO_IATA) {
      const m = pat.exec(text);
      if (m) cityHits.push({ idx: m.index, code });
    }
    cityHits.sort((a, b) => a.idx - b.idx);
    for (const ch of cityHits) {
      if (!detectedAirports.includes(ch.code)) detectedAirports.push(ch.code);
    }
  }

  if (routeLegs.length > 0) {
    result.sector = routeLegs[0];
    if (routeLegs.length > 1 && routeLegs[1] !== routeLegs[0]) {
      result.returnSector = routeLegs[1];
    }
  } else if (detectedAirports.length >= 2) {
    result.sector = `${detectedAirports[0]}-${detectedAirports[1]}`;
    if (detectedAirports.length >= 4 && detectedAirports[2] !== detectedAirports[3]) {
      result.returnSector = `${detectedAirports[2]}-${detectedAirports[3]}`;
    } else if (detectedAirports.length === 3 && detectedAirports[2] === detectedAirports[0]) {
      result.returnSector = `${detectedAirports[1]}-${detectedAirports[2]}`;
    } else if (detectedAirports.length === 3 && detectedAirports[2] !== detectedAirports[1]) {
      result.sector = `${detectedAirports[0]}-${detectedAirports[1]}-${detectedAirports[2]}`;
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
    /(?:itinerary\s+generated|generated\s+on|booked\s+on|booking\s+date|issued\s+on|date\s+of\s+issue|printed\s+on|call\s+cent(?:re|er)|helpline|chat\s+with|\(utc\)|\(gmt\)|web\s*check[-\s]*in|baggage\s+drop)/i.test(
      line
    );

  const travelDateCandidates: string[] = [];
  for (const line of lines) {
    const matches = line.match(dateTokenRegex) || [];
    for (const rawDt of matches) {
      const iso = parseDateToken(rawDt);
      if (!iso) continue;
      if (/\b(?:dob|birth|passport\s*exp|expiry|valid\s*until)\b/i.test(line)) {
        continue;
      }
      if (/\b(?:issue|issued|booked\s*on|booking\s*date|generated\s*on|printed\s*on)\b/i.test(line) && !/\btravel|depart|journey|onward\b/i.test(line)) {
        if (!result.issueDate) result.issueDate = iso;
      } else if (/\b(?:return|inbound|back)\b/i.test(line) && !/\btravel|outbound\b/i.test(line)) {
        if (!result.returnDate) result.returnDate = iso;
      } else {
        if (!travelDateCandidates.includes(iso)) travelDateCandidates.push(iso);
      }
    }
  }

  if (travelDateCandidates.length > 0) {
    result.travelDate = travelDateCandidates[0];
    if (!result.returnDate && travelDateCandidates.length > 1) {
      const later = travelDateCandidates.find((d) => d > result.travelDate!);
      if (later) result.returnDate = later;
    }
  } else if (result.issueDate) {
    // Only if no non-metadata travel date was found anywhere, wait — keep travelDate undefined unless flight header had date
  }

  // 5. Departure & Arrival Times (ignore PDF metadata timestamps like "Booked on ... 03:00 (UTC)" & "Generated on ... 03:02 (UTC)")
  const nonMetadataText = lines.filter((l) => !isMetadataLine(l)).join("\n");

  // 5a. Priority: Duration-bridged flight time pattern e.g. "14:50  4h 40m  22:00" (even across slightly offset PDF lines)
  const durationTimeMatch = nonMetadataText.match(
    /\b(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)\b[\s\S]{0,200}?\b\d{1,2}\s*(?:h|hr|hrs)\s*(?:\d{1,2}\s*(?:m|min|mins))?\b[\s\S]{0,200}?\b(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)\b/i
  );
  if (durationTimeMatch) {
    result.departureTime = normalizeTime24(durationTimeMatch[1]) || undefined;
    result.arrivalTime = normalizeTime24(durationTimeMatch[2]) || undefined;
  }

  // 5b. Labeled Departure / Arrival times
  if (!result.departureTime) {
    const labeledDep = nonMetadataText.match(/(?:Dep(?:arture)?|Dept|Depart(?:s|ing)?)\s*(?:Time)?\s*[:\-–]?\s*(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)/i);
    if (labeledDep) result.departureTime = normalizeTime24(labeledDep[1]) || undefined;
  }
  if (!result.arrivalTime) {
    const labeledArr = nonMetadataText.match(/(?:Arr(?:ival|ivel)?|Arrive(?:s|ing)?)\s*(?:Time)?\s*[:\-–]?\s*(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)/i);
    if (labeledArr) result.arrivalTime = normalizeTime24(labeledArr[1]) || undefined;
  }

  // 5c. Time range e.g. "14:50 - 22:00"
  if (!result.departureTime || !result.arrivalTime) {
    const timeRange = nonMetadataText.match(/\b(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)\s*(?:hrs?)?\s*[-–—→to]+\s*(\d{1,2}[:.]\d{2}(?:\s*[AP]M)?)/i);
    if (timeRange) {
      if (!result.departureTime) result.departureTime = normalizeTime24(timeRange[1]) || undefined;
      if (!result.arrivalTime) result.arrivalTime = normalizeTime24(timeRange[2]) || undefined;
    }
  }

  // 5d. Fallback: remaining HH:mm tokens strictly from non-metadata lines
  if (!result.departureTime || !result.arrivalTime) {
    const allTimes = nonMetadataText.match(/\b\d{1,2}:\d{2}(?:\s*[AP]M)?\b/gi) || [];
    const normalizedTimes = allTimes
      .map((t) => normalizeTime24(t))
      .filter((t): t is string => Boolean(t));
    if (!result.departureTime && normalizedTimes.length > 0) {
      result.departureTime = normalizedTimes[0];
    }
    if (!result.arrivalTime && normalizedTimes.length > 1) {
      const nextDistinct = normalizedTimes.find((t) => t !== result.departureTime);
      if (nextDistinct) result.arrivalTime = nextDistinct;
    }
  }

  // 6. Baggage Allowance (prefer Check-in baggage weight/pieces over cabin baggage)
  const bagPatterns = [
    /\b(\d+\s*(?:piece|pieces|pcs|pc)\s*(?:\([^)]+\)|\*?\s*\d+\s*(?:kg|bag)s?)?|(?:\d+\s*[x*]\s*)?\d{2}\s*kg(?:\s*\([^)]+\))?)\s*(?:check[-\s]?in|checked)/i,
    /(?:Check[-\s]?in\s*Baggage|Checked\s*Baggage|Baggage)\s*[:\-\n]?\s*((?:\d+\s*[x*]\s*)?\d{2}\s*kg|\d+\s*(?:piece|pieces|pcs|pc)[^\n,;]{0,25})/i,
    /\b(\d+\s*(?:piece|pieces|pcs|pc)\s*(?:\([^)]+\)|\*?\s*\d+\s*(?:kg|bag)s?)?|(?:\d+\s*[x*]\s*)?\d{2}\s*kg(?:\s*\([^)]+\))?)\b/i,
  ];
  for (const bp of bagPatterns) {
    const bm = nonMetadataText.match(bp);
    if (bm && bm[1]) {
      result.baggage = bm[1].replace(/^[+\s:,-]+/, "").trim();
      break;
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
    [/\bair\s*india\s*express\b/i, "AIR INDIA EXPRESS"],
    [/\bindigo\b/i, "INDIGO"],
    [/\bair\s*arabia\b/i, "AIR ARABIA"],
    [/\bflynas\b/i, "FLYNAS"],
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

  // 9. Passenger Names & Pax Count (support multi-line wrapped surnames like "Mr ABDUL SHEMEER \n CHIRALAKKANDY")
  const foundNames: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\s+(?:E-?Ticket|Ticket\s*No|Seat|Cabin|Baggage|PNR)\b.*$/i, "").trim();
    const titleMatch = line.match(/\b(?:MR|MRS|MS|MISS|MSTR|MASTER|DR)\.?\s+([A-Z][A-Z\s.]{2,45})/i);
    if (titleMatch) {
      let rawFull = titleMatch[1];
      // Check if next line is an uppercase surname continuation (not a route, date, or keyword)
      const nextLine = lines[i + 1];
      if (
        nextLine &&
        /^[A-Z][A-Z\s]{2,30}$/.test(nextLine) &&
        !ALL_KNOWN_AIRPORTS.has(nextLine.trim()) &&
        !/\b(KWI|CCJ|DXB|VALUE|LITE|SEAT|NAME|ONWARD|FARE|CONFIRMED|DIRECT|CABIN|BAGGAGE|TOTAL)\b/i.test(nextLine)
      ) {
        rawFull = `${rawFull} ${nextLine}`;
      }
      const cleaned = cleanPassengerName(rawFull);
      if (cleaned.length >= 3 && !NON_PNR_WORDS.has(cleaned.toUpperCase())) {
        if (!foundNames.some((n) => n.toLowerCase() === cleaned.toLowerCase())) {
          foundNames.push(cleaned);
        }
      }
    }
  }

  if (foundNames.length === 0) {
    const labeledName = text.match(/(?:Passenger\s*(?:Name|Names)?|Travell?er\s*(?:Name|Names)?|Guest\s*Name|Name\s*of\s*Passenger)\s*[:\-]?\s*([A-Za-z][A-Za-z\s.,]{2,55})/i);
    if (labeledName) {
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

  // 10. Phone, Email, Passport No, Total Amount (skip airline helpline numbers)
  const phoneLines = lines.filter((l) => !/(?:call\s*cent(?:re|er)|chat\s+with|helpline|support|080-)/i.test(l)).join("\n");
  const phoneMatch = phoneLines.match(/(?:\+?\d{1,3}[-\s]?)?\b([6-9]\d{9}|\d{8,12})\b/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/[^\d+]/g, "");
    if (digits.length >= 10 && digits.length <= 14) {
      result.phone = digits;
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
