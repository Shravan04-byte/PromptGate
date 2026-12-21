// Detects personal data in prompt text. Findings are non-overlapping { start, end, type } spans
// with UTF-16 offsets (JavaScript string indices), which is what maskText expects.

// Verhoeff checksum tables: dihedral-group multiplication (D) and position permutation (P).
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];

export function isValidVerhoeff(digits) {
  if (typeof digits !== "string" || !/^\d+$/.test(digits)) {
    return false;
  }
  let check = 0;
  for (let position = 0; position < digits.length; position += 1) {
    const digit = digits.charCodeAt(digits.length - 1 - position) - 48;
    check = D[check][P[position % 8][digit]];
  }
  return check === 0;
}

// Every pattern must sit on an alphanumeric boundary. Number patterns also refuse a neighbouring
// digit group, joined by one space or hyphen, that would extend the same format (another 4-digit
// group for Aadhaar, a 1-3 digit code for mobile), so nothing is cut out of a longer number while
// two separate numbers side by side are both still found.
const DETECTORS = [
  {
    type: "email",
    pattern: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9][A-Za-z0-9._%+-]{0,63}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.){1,10}[A-Za-z]{2,24}(?![A-Za-z0-9-])/g
  },
  {
    // The provider is letters only and may not continue as ".tld", so an email never matches here.
    type: "upi",
    pattern: /(?<![A-Za-z0-9._-])[A-Za-z0-9][A-Za-z0-9._-]{1,255}@[A-Za-z]{2,64}(?![A-Za-z0-9@-]|\.[A-Za-z0-9])/g
  },
  {
    // 4-4-4 digits with one consistent separator (space, hyphen or none); must pass Verhoeff.
    type: "aadhaar",
    pattern: /(?<![A-Za-z0-9]|(?<!\d)\d{4}[ -])[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?![A-Za-z0-9]|[ -]\d{4}(?!\d))/g,
    accept: (value) => isValidVerhoeff(value.replace(/[ -]/g, ""))
  },
  {
    // The 4th letter is the PAN holder type.
    type: "pan",
    pattern: /(?<![A-Za-z0-9])[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/gi
  },
  {
    type: "ifsc",
    pattern: /(?<![A-Za-z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/gi
  },
  {
    // Optional +91 or 0 prefix; 10 digits starting 6-9, optionally split 5+5.
    type: "mobile",
    pattern: /(?<![A-Za-z0-9+]|(?<!\d)\d{1,3}[ -])(?:(?:\+91|0)[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![A-Za-z0-9]|[ -]\d{1,3}(?!\d))/g
  }
];

// Tie-break for equal-length overlapping matches; lower wins.
const PRIORITY = { email: 0, upi: 1, aadhaar: 2, pan: 3, ifsc: 4, mobile: 5 };

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

export async function detectPersonalData(text) {
  if (typeof text !== "string" || text.length === 0) {
    return [];
  }

  const candidates = [];
  for (const { type, pattern, accept } of DETECTORS) {
    for (const match of text.matchAll(pattern)) {
      if (accept && !accept(match[0])) {
        continue;
      }
      candidates.push({ start: match.index, end: match.index + match[0].length, type });
    }
  }

  // An email is never reported as a UPI ID, even partially.
  const emails = candidates.filter((candidate) => candidate.type === "email");
  const eligible = candidates.filter(
    (candidate) => candidate.type !== "upi" || !emails.some((email) => overlaps(candidate, email))
  );

  // Longest match wins; equal lengths fall back to type priority, then position.
  eligible.sort(
    (a, b) =>
      b.end - b.start - (a.end - a.start) ||
      PRIORITY[a.type] - PRIORITY[b.type] ||
      a.start - b.start
  );
  const accepted = [];
  for (const candidate of eligible) {
    if (!accepted.some((kept) => overlaps(kept, candidate))) {
      accepted.push(candidate);
    }
  }
  return accepted.sort((a, b) => a.start - b.start);
}
