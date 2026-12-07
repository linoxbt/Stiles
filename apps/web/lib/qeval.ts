// Parsing of vm/qeval results, shared by server and browser code.
// qeval prints each return value as "(<value> <type>)", one per line;
// strings are Go-quoted.

/** Decodes a Go-quoted string literal (the body between the quotes). */
export function unquoteGo(body: string): string {
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== "\\") {
      out += c;
      continue;
    }
    const n = body[++i];
    switch (n) {
      case "n": out += "\n"; break;
      case "t": out += "\t"; break;
      case "r": out += "\r"; break;
      case "\\": out += "\\"; break;
      case '"': out += '"'; break;
      case "'": out += "'"; break;
      case "x": out += String.fromCharCode(parseInt(body.slice(i + 1, i + 3), 16)); i += 2; break;
      case "u": out += String.fromCharCode(parseInt(body.slice(i + 1, i + 5), 16)); i += 4; break;
      case "U": out += String.fromCodePoint(parseInt(body.slice(i + 1, i + 9), 16)); i += 8; break;
      default: out += n;
    }
  }
  return out;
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
