[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/seviragrup45/reverse-lines-first-pass/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/seviragrup45/reverse-lines-first-pass/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)

# reverse-lines-first-pass

Byte-exact line reversal written for Node.js 22 using only the standard library (`node:fs` and `node:path`).

- Splits strictly on LF (`0x0A`); CR (`0x0D`), UTF-8 BOM, vertical tab, U+2028/U+2029, and all other raw bytes are preserved verbatim.
- Reverses line order in a single output `Buffer` allocation, terminating every output line with LF (empty input yields empty output).

## Usage

### File argument mode (writes raw bytes to stdout)

```bash
node main.ts path/to/input.in > output.out
```

### Grader mode (no arguments)

Reads the single `.in` file from `/input/<id>.in` and writes the result to `/output/<id>.out`, creating `/output` if needed:

```bash
node main.ts
```
