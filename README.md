# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/xantuyz/iban-validator-01/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![make.fun reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/xantuyz/iban-validator-01/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A single-pass byte scanner in Node (`main.ts`, plain JavaScript) that
validates one candidate IBAN per line: it reads `/input/<id>.in` and
writes `<CC> VALID` / `<CC> INVALID` (or `XX INVALID` when a line has
fewer than two leading ASCII letters) to `/output/<id>.out`. With no
`/input` directory it reads stdin and writes stdout, so the public
sample runs locally:

```sh
printf 'GB82 WEST 1234 5698 7654 32\nDE89 3704 0044 0532 0130 01\n12345\n' | node main.ts
# GB VALID
# DE INVALID
# XX INVALID
```

## How it is fast

- One pass over the raw input bytes; spaces are skipped and `a-z` is
  folded to `A-Z` inline. No per-line strings, regexes, or `BigInt`.
- The checksum's rearrangement is folded into the stream: the body
  (characters from position 4) accumulates into one small integer that
  is reduced mod 97 only when it passes 100000, and the head (country
  letters + check digits, six decimal digits) is combined at the end
  via `10^6 mod 97 = 27`.
- A line whose answer is already decided (fewer than two leading ASCII
  letters, a bad character, a letter among the check digits, or a 35th
  character) is abandoned with a native `Buffer.indexOf` memchr for
  the next newline.
- Output is written byte-by-byte into one preallocated buffer and
  flushed with a single write. `package.json` pins CommonJS so Node
  skips ESM syntax detection on startup.

Validity is exactly the brief's rule: after removing spaces and
upper-casing, length 15..34, `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and the
rearranged number congruent to 1 mod 97. No country list or
country-length table is consulted.

## License

MIT — see [LICENSE](LICENSE).
