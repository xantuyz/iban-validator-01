const { readFileSync, writeFileSync, readdirSync } = require('node:fs');

// Fastest bulk IBAN checksum validator: one pass over the input bytes.
// Spaces are skipped and a-z is folded to A-Z as bytes arrive; there are
// no per-line strings, regexes or BigInt anywhere.
//
// The checksum moves the first four characters to the end, so while
// streaming we accumulate the body (characters from position 4 on) into
// `acc` and the head (country letters + check digits, always six decimal
// digits when well formed) into `head`. The full number is then
// body * 10^6 + head, and 10^6 mod 97 = 27, so a line is valid iff
// (acc mod 97) * 27 + head is 1 mod 97. `acc` is reduced whenever it
// passes 100000, which keeps it a small integer and the mods cheap.
//
// A line whose answer is already decided (fewer than two leading ASCII
// letters, a bad character, a letter among the check digits, or a 35th
// character) is abandoned with a native memchr for the next newline.
// The output buffer is sized for the worst case (11 bytes per input
// byte) so the hot loop never checks capacity; untouched pages of the
// unsafe allocation are never faulted in.

let buf;
let outPath = null;
try {
  const names = readdirSync('/input');
  let name = null;
  for (let k = 0; k < names.length; k++) {
    if (names[k].endsWith('.in')) { name = names[k]; break; }
  }
  if (name === null && names.length > 0) name = names[0];
  if (name !== null) {
    buf = readFileSync('/input/' + name);
    const id = name.endsWith('.in') ? name.slice(0, -3) : name;
    outPath = '/output/' + id + '.out';
  }
} catch {
  buf = undefined;
}
if (buf === undefined) buf = readFileSync(0); // local sample via stdin

const n = buf.length;
const out = Buffer.allocUnsafe(n * 11 + 11);
let o = 0;
let i = 0;
let c0 = 0;
let c1 = 0;
let len = 0;
let acc = 0;
let head = 0;
// A final line with no trailing LF still gets its answer, unless it was
// already answered by the invalid-line skip below.
let pending = n > 0 && buf[n - 1] !== 10 ? 1 : 0;

while (i < n) {
  let c = buf[i++];
  if (c <= 32) {
    if (c === 10) {
      if (len < 2) {
        out[o] = 88; out[o + 1] = 88;
        out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
        out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
        out[o + 10] = 10;
        o += 11;
      } else if (len >= 15 && ((acc % 97) * 27 + head) % 97 === 1) {
        out[o] = c0; out[o + 1] = c1;
        out[o + 2] = 32; out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76;
        out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10;
        o += 9;
      } else {
        out[o] = c0; out[o + 1] = c1;
        out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
        out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
        out[o + 10] = 10;
        o += 11;
      }
      len = 0; acc = 0; head = 0;
      continue;
    }
    if (c === 32 || c === 13) continue;
    // Any other control byte is junk: fall through and let the range
    // checks below reject it.
  }
  if (c > 90) c -= 32; // a-z -> A-Z; every other byte stays out of range
  if (len >= 4) {
    if (len < 34 && c >= 48 && c <= 57) {
      acc = acc * 10 + c - 48;
    } else if (len < 34 && c >= 65 && c <= 90) {
      acc = acc * 100 + c - 55;
    } else {
      // Bad character, or a 35th character: invalid whatever follows.
      out[o] = c0; out[o + 1] = c1;
      out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
      out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
      out[o + 10] = 10;
      o += 11;
      const j = buf.indexOf(10, i);
      if (j < 0) { i = n; pending = 0; } else i = j + 1;
      len = 0; acc = 0; head = 0;
      continue;
    }
    if (acc > 100000) acc %= 97;
  } else if (len >= 2) {
    if (c < 48 || c > 57) {
      out[o] = c0; out[o + 1] = c1;
      out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
      out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
      out[o + 10] = 10;
      o += 11;
      const j = buf.indexOf(10, i);
      if (j < 0) { i = n; pending = 0; } else i = j + 1;
      len = 0; acc = 0; head = 0;
      continue;
    }
    head = head * 10 + c - 48;
  } else if (len === 1) {
    if (c < 65 || c > 90) {
      out[o] = 88; out[o + 1] = 88;
      out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
      out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
      out[o + 10] = 10;
      o += 11;
      const j = buf.indexOf(10, i);
      if (j < 0) { i = n; pending = 0; } else i = j + 1;
      len = 0; acc = 0; head = 0;
      continue;
    }
    c1 = c;
    head = head * 100 + c - 55;
  } else {
    if (c < 65 || c > 90) {
      out[o] = 88; out[o + 1] = 88;
      out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
      out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
      out[o + 10] = 10;
      o += 11;
      const j = buf.indexOf(10, i);
      if (j < 0) { i = n; pending = 0; } else i = j + 1;
      len = 0; acc = 0; head = 0;
      continue;
    }
    c0 = c;
    head = c - 55;
  }
  len++;
}

if (pending) {
  if (len < 2) {
    out[o] = 88; out[o + 1] = 88;
    out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
    out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
    out[o + 10] = 10;
    o += 11;
  } else if (len >= 15 && ((acc % 97) * 27 + head) % 97 === 1) {
    out[o] = c0; out[o + 1] = c1;
    out[o + 2] = 32; out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76;
    out[o + 6] = 73; out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    out[o] = c0; out[o + 1] = c1;
    out[o + 2] = 32; out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86;
    out[o + 6] = 65; out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68;
    out[o + 10] = 10;
    o += 11;
  }
}

if (outPath !== null) writeFileSync(outPath, out.subarray(0, o));
else writeFileSync(1, out.subarray(0, o));
