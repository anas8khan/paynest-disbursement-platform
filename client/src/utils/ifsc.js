// Demo IFSC directory. In production this is replaced by the RBI IFSC master (or an IFSC lookup API).
export const BANKS = {
  SBIN: "State Bank of India",
  HDFC: "HDFC Bank",
  ICIC: "ICICI Bank",
  UTIB: "Axis Bank",
  PUNB: "Punjab National Bank",
  KKBK: "Kotak Mahindra Bank",
  BARB: "Bank of Baroda",
  CNRB: "Canara Bank",
  UBIN: "Union Bank of India",
  IDIB: "Indian Bank",
  YESB: "Yes Bank",
  INDB: "IndusInd Bank",
  IDFB: "IDFC FIRST Bank",
  BKID: "Bank of India",
  FDRL: "Federal Bank",
  PRTN: "Partner Bank (demo)",
};

const CITIES = ["Mumbai – Andheri East", "New Delhi – Connaught Place", "Bengaluru – Koramangala", "Pune – Shivajinagar", "Kolkata – Park Street", "Chennai – T. Nagar", "Hyderabad – Banjara Hills", "Ahmedabad – Navrangpura", "Jaipur – MI Road", "Lucknow – Hazratganj", "Patna – Fraser Road", "Ranchi – Main Road"];

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function lookupIfsc(raw = "") {
  const ifsc = raw.trim().toUpperCase();
  if (!IFSC_RE.test(ifsc)) return { valid: false, ifsc, error: "IFSC must be 11 characters: 4 letters, 0, then 6 letters/digits (e.g. HDFC0001234)." };
  const bank = BANKS[ifsc.slice(0, 4)];
  if (!bank) return { valid: false, ifsc, error: "Bank code not found in the IFSC directory." };
  const n = [...ifsc.slice(5)].reduce((s, c) => s + c.charCodeAt(0), 0);
  return { valid: true, ifsc, bank, branch: CITIES[n % CITIES.length] };
}

export const ACCOUNT_RE = /^\d{9,18}$/;
