// Generates a unique temporary demo reference number in the format:
// PARTH-YYYY-XXXXXX (where YYYY is the current year and XXXXXX is 6 digits).
// Note: This ID is for demo display only and is NOT an official government ticket.

function generateSixDigits() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return String(buffer[0] % 1000000).padStart(6, '0');
  }
  return String(Math.floor(Math.random() * 1000000)).padStart(6, '0');
}

export function generateReferenceNumber(existingComplaints = []) {
  const year = new Date().getFullYear();
  const usedIds = new Set(existingComplaints.map((item) => item.referenceNumber));

  let candidate = `PARTH-${year}-${generateSixDigits()}`;
  let attempts = 0;

  while (usedIds.has(candidate) && attempts < 100) {
    candidate = `PARTH-${year}-${generateSixDigits()}`;
    attempts += 1;
  }

  return candidate;
}
