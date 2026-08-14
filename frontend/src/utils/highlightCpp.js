// Tiny C/C++ tokenizer for display only — enough to colour the firmware
// sketch in the app's own palette without pulling in a full highlighting
// library for one read-only view.
//
// Returns an array of { text, cls } tokens; cls is "" for plain text.

const KEYWORDS = new Set([
  "auto", "break", "case", "char", "const", "continue", "default", "do", "double",
  "else", "enum", "extern", "float", "for", "goto", "if", "inline", "int", "long",
  "register", "return", "short", "signed", "sizeof", "static", "struct", "switch",
  "typedef", "union", "unsigned", "void", "volatile", "while", "bool", "true",
  "false", "class", "namespace", "new", "delete", "nullptr", "public", "private",
  "protected", "template", "this", "using", "virtual", "operator", "friend",
  "explicit", "constexpr", "override", "final", "try", "catch", "throw",
]);

const TYPES = new Set([
  "uint8_t", "uint16_t", "uint32_t", "uint64_t", "int8_t", "int16_t", "int32_t",
  "int64_t", "size_t", "String", "File", "JsonObject", "JsonArray", "JsonDocument",
  "StaticJsonDocument", "AsyncWebServer", "AsyncWebSocket", "AsyncWebServerRequest",
  "AsyncWebServerResponse", "AsyncResponseStream", "Preferences", "Adafruit_ADS1115",
  "hw_timer_t", "portMUX_TYPE", "adsGain_t", "IPAddress",
]);

export function highlightCpp(source) {
  const tokens = [];
  let i = 0;
  const n = source.length;
  let buf = "";

  const flush = () => {
    if (buf) {
      tokens.push({ text: buf, cls: "" });
      buf = "";
    }
  };
  const push = (text, cls) => {
    flush();
    tokens.push({ text, cls });
  };

  while (i < n) {
    const c = source[i];
    const next = source[i + 1];

    // line comment
    if (c === "/" && next === "/") {
      let j = i;
      while (j < n && source[j] !== "\n") j++;
      push(source.slice(i, j), "cm");
      i = j;
      continue;
    }

    // block comment
    if (c === "/" && next === "*") {
      let j = i + 2;
      while (j < n && !(source[j] === "*" && source[j + 1] === "/")) j++;
      j = Math.min(n, j + 2);
      push(source.slice(i, j), "cm");
      i = j;
      continue;
    }

    // preprocessor directive — highlight the directive word only, so the
    // rest of the line still tokenizes normally (e.g. the <Header.h> after)
    if (c === "#" && (i === 0 || source[i - 1] === "\n")) {
      let j = i + 1;
      while (j < n && /[a-zA-Z]/.test(source[j])) j++;
      push(source.slice(i, j), "k1");
      i = j;
      continue;
    }

    // string / char literal
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && source[j] !== c) {
        if (source[j] === "\\") j++;
        j++;
      }
      j = Math.min(n, j + 1);
      push(source.slice(i, j), "k4");
      i = j;
      continue;
    }

    // include target <...>  (only right after an include directive)
    if (c === "<" && /#include\s*$/.test(source.slice(Math.max(0, i - 20), i))) {
      let j = i;
      while (j < n && source[j] !== ">" && source[j] !== "\n") j++;
      j = Math.min(n, j + 1);
      push(source.slice(i, j), "k4");
      i = j;
      continue;
    }

    // number
    if (/[0-9]/.test(c) && !/[a-zA-Z_]/.test(source[i - 1] || "")) {
      let j = i;
      while (j < n && /[0-9a-fA-FxX._]/.test(source[j])) j++;
      push(source.slice(i, j), "k2");
      i = j;
      continue;
    }

    // identifier / keyword
    if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_]/.test(source[j])) j++;
      const word = source.slice(i, j);
      if (KEYWORDS.has(word)) push(word, "k1");
      else if (TYPES.has(word)) push(word, "k3");
      else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) push(word, "k2"); // CONSTANT_CASE
      else buf += word;
      i = j;
      continue;
    }

    buf += c;
    i++;
  }
  flush();
  return tokens;
}
