// Parsing of vm/qeval results, shared by server and browser code.
// qeval prints each return value as "(<value> <type>)", one per line;
// strings are Go-quoted (strconv.Quote).

const utf8 = new TextEncoder();

/**
 * Decodes the body of a Go-quoted string literal. Go escapes bytes, not
 * characters (\x and octal escapes can split a UTF-8 sequence), so this
 * collects bytes and decodes them as UTF-8 at the end.
 */
export function unquoteGo(body: string): string {
  const bytes: number[] = [];
  const push = (s: string) => { for (const b of utf8.encode(s)) bytes.push(b); };
  const hex = (from: number, n: number) => {
    const h = body.slice(from, from + n);
    if (h.length !== n || !/^[0-9a-fA-F]+$/.test(h)) throw new Error("bad escape in qeval string");
    return parseInt(h, 16);
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== "\\") {
      const cp = body.codePointAt(i)!;
      push(String.fromCodePoint(cp));
      if (cp > 0xffff) i++;
      continue;
    }
    const n = body[++i];
    switch (n) {
      case "a": bytes.push(7); break;
      case "b": bytes.push(8); break;
      case "f": bytes.push(12); break;
      case "n": bytes.push(10); break;
      case "r": bytes.push(13); break;
      case "t": bytes.push(9); break;
      case "v": bytes.push(11); break;
      case "\\": case '"': case "'": bytes.push(n.charCodeAt(0)); break;
      case "x": bytes.push(hex(i + 1, 2)); i += 2; break;
      case "u": push(String.fromCodePoint(hex(i + 1, 4))); i += 4; break;
      case "U": push(String.fromCodePoint(hex(i + 1, 8))); i += 8; break;
      default:
        if (n >= "0" && n <= "7") { bytes.push(parseInt(body.slice(i, i + 3), 8) & 0xff); i += 2; break; }
        throw new Error("bad escape in qeval string");
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Extracts the first string result from qeval output. */
export function parseString(raw: string): string {
  const m = raw.match(/^\("((?:[^"\\]|\\.)*)" string\)/s);
  if (!m) throw new Error("expected a string result, got: " + raw.slice(0, 120));
  return unquoteGo(m[1]);
}

/** Extracts the first bool result from qeval output. */
export function parseBool(raw: string): boolean {
  const m = raw.match(/^\((true|false) bool\)/);
  if (!m) throw new Error("expected a bool result, got: " + raw.slice(0, 120));
  return m[1] === "true";
}

/** Quotes s as a Gno raw string literal for a qeval expression. */
export function gnoString(s: string): string {
  if (s.includes("`")) throw new Error("backticks are not allowed here");
  return "`" + s + "`";
}

/** Quotes s as a single shell word. */
export function shellQuote(s: string): string {
  return "'" + s.replace(/'/g, "'\\''") + "'";
}

/** Quotes s as an interpreted Gno string literal ("..."). */
export function gnoQuoted(s: string): string {
  return JSON.stringify(s); // JSON string escapes are valid Go escapes
}
