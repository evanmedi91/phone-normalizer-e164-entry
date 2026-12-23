// Seven Steps to E.164 -- implements the brief's reading order
// exactly: (1) drop a well-formed extension tail, (2) keep only
// digits and at most one leading +, noise removed, (3) apply the
// first fitting prefix case (+, 00, 011, bare trunk 0 invalid,
// 10-digit North American, else calling code as if +), (4) match
// one of the 46 calling codes, (5) drop one trunk 0 where the
// table says so, (6) check national length and leading digit
// (Italy +39 may keep a leading 0; +1 must start 2-9), (7) answer
// +code+national, or INVALID. Reads the single file in /input,
// writes one answer per line to the matching /output/<id>.out.
import * as fs from "node:fs";
import * as path from "node:path";

// code -> [trunkIsZero, allowed national lengths]
const TABLE: Record<string, [boolean, number[]]> = {
  "1": [false, [10]], "20": [true, [8, 9, 10]], "27": [true, [9]],
  "30": [false, [10]], "31": [true, [9]], "32": [true, [8, 9]],
  "33": [true, [9]], "34": [false, [9]],
  "39": [false, [6, 7, 8, 9, 10, 11]], "40": [true, [9]],
  "41": [true, [9]], "44": [true, [9, 10]], "45": [false, [8]],
  "46": [true, [7, 8, 9]], "47": [false, [8]], "48": [false, [9]],
  "49": [true, [6, 7, 8, 9, 10, 11]], "51": [true, [8, 9]],
  "52": [false, [10]], "55": [true, [10, 11]], "56": [false, [9]],
  "60": [true, [8, 9, 10]], "61": [true, [9]],
  "64": [true, [8, 9, 10]], "65": [false, [8]], "66": [true, [8, 9]],
  "81": [true, [9, 10]], "82": [true, [8, 9, 10]],
  "84": [true, [9, 10]], "86": [true, [10, 11]], "90": [true, [10]],
  "91": [true, [10]], "92": [true, [9, 10]], "94": [true, [9]],
  "212": [true, [9]], "234": [true, [8, 10]], "254": [true, [9]],
  "351": [false, [9]], "353": [true, [7, 8, 9]], "380": [true, [9]],
  "420": [false, [9]], "852": [false, [8]], "886": [true, [8, 9]],
  "966": [true, [9]], "971": [true, [8, 9]], "972": [true, [8, 9]],
};
const EXT = /^(?:extension|ext\.?|x|#)[ \t]*\d{1,6}[ \t]*$/i;

function normalize(line: string): string {
  // Step 1: extension tail.
  let numberPart = line;
  const tailAt = line.search(/[A-Za-z#]/);
  if (tailAt >= 0) {
    if (!EXT.test(line.slice(tailAt))) return "INVALID";
    numberPart = line.slice(0, tailAt);
  }
  // Step 2: characters.
  let plus = false, digits = "";
  for (const ch of numberPart) {
    if (ch >= "0" && ch <= "9") digits += ch;
    else if (ch === "+") {
      if (plus || digits.length > 0) return "INVALID";
      plus = true;
    } else if (!" \t-./()".includes(ch)) return "INVALID";
  }
  if (!digits) return "INVALID";
  // Step 3: international prefix, first fitting case.
  if (!plus) {
    if (digits.startsWith("00")) digits = digits.slice(2);
    else if (digits.startsWith("011")) digits = digits.slice(3);
    else if (digits.startsWith("0")) return "INVALID";
    else if (digits.length === 10 && digits[0] >= "2") {
      return "+1" + digits;
    }
  }
  // Step 4: calling code (no code begins with another).
  let code = "";
  for (const len of [3, 2, 1]) {
    const cand = digits.slice(0, len);
    if (TABLE[cand]) { code = cand; break; }
  }
  if (!code) return "INVALID";
  const [trunkZero, lengths] = TABLE[code];
  let national = digits.slice(code.length);
  // Step 5: trunk prefix.
  if (trunkZero && national.startsWith("0")) national = national.slice(1);
  // Step 6: national number.
  if (!lengths.includes(national.length)) return "INVALID";
  if (national.startsWith("0") && code !== "39") return "INVALID";
  if (code === "1" && national[0] < "2") return "INVALID";
  // Step 7: answer.
  return "+" + code + national;
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(inDir).sort()[0];
const text = fs.readFileSync(path.join(inDir, name), "utf8");
const lines = text.split("\n");
if (lines.length && lines[lines.length - 1] === "") lines.pop();
const answers = lines.map((line) =>
  normalize(line.endsWith("\r") ? line.slice(0, -1) : line));
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, name.replace(/\.in$/, "") + ".out"),
  answers.join("\n") + (answers.length ? "\n" : ""));
