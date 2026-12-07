// Splits free text into plain and link segments so web addresses typed by
// members can be rendered as clickable links.

export type TextSegment =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string };

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>]+/gi;
const TRAILING_PUNCTUATION = /[.,!?;:'"]$/;
const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Removes sentence punctuation and unbalanced closing brackets from the end of a matched address. */
function trimTrailing(url: string): string {
  let result = url;
  while (result.length > 0) {
    const last = result[result.length - 1];
    if (TRAILING_PUNCTUATION.test(result)) {
      result = result.slice(0, -1);
    } else if (CLOSERS[last] && count(result, last) > count(result, CLOSERS[last])) {
      result = result.slice(0, -1);
    } else {
      break;
    }
  }
  return result;
}

export function linkifyText(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  if (!text) return segments;
  let cursor = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const previous = segments[segments.length - 1];
    if (previous && previous.type === "text") previous.value += value;
    else segments.push({ type: "text", value });
  };
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const value = trimTrailing(match[0]);
    const isHttp = /^https?:\/\//i.test(value);
    // Skip matches with nothing after the prefix, such as a bare "www." or "https://".
    const rest = isHttp ? value.replace(/^https?:\/\//i, "") : value.slice(4);
    pushText(text.slice(cursor, start));
    if (!rest) {
      pushText(match[0]);
    } else {
      segments.push({ type: "link", value, href: isHttp ? value : `https://${value}` });
      pushText(match[0].slice(value.length));
    }
    cursor = start + match[0].length;
  }
  pushText(text.slice(cursor));
  return segments;
}
