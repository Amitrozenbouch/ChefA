/**
 * Builds the chef's permanent link (/chef/<slug>) from their name, in Latin letters so it reads well
 * in WhatsApp previews. Hebrew is transliterated roughly (עמית → amit, נועה → noa).
 * Returns "" when nothing usable is left; the caller then falls back to "chef-xxxx".
 * Must match the DB check: ^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$
 */
const LETTERS: Record<string, string> = {
  ב: "b",
  ג: "g",
  ד: "d",
  ז: "z",
  ח: "ch",
  ט: "t",
  כ: "k",
  ך: "ch",
  ל: "l",
  מ: "m",
  ם: "m",
  נ: "n",
  ן: "n",
  ס: "s",
  פ: "p",
  ף: "f",
  צ: "tz",
  ץ: "tz",
  ק: "k",
  ר: "r",
  ש: "sh",
  ת: "t",
};

const isHebrew = (c: string | undefined) => !!c && /[א-ת]/.test(c);

export function slugify(name: string): string {
  const chars = [...name.trim().toLowerCase().normalize("NFKD").replace(/[֑-ׇ̀-ͯ]/g, "")];
  let out = "";

  chars.forEach((ch, i) => {
    const prev = chars[i - 1];
    const next = chars[i + 1];
    const wordStart = !isHebrew(prev);
    const wordEnd = !isHebrew(next);
    const endsWithA = out.endsWith("a");

    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (ch === "ו") out += wordStart || next === "ו" ? "v" : prev === "ו" ? "" : "o";
    else if (ch === "י") out += wordStart || next === "י" ? "y" : prev === "י" ? "" : "i";
    else if (ch === "ה") out += wordEnd ? (endsWithA ? "" : "a") : "h";
    else if (ch === "א" || ch === "ע") out += endsWithA ? "" : "a";
    else if (LETTERS[ch]) out += LETTERS[ch];
    else out += "-";
  });

  const slug = out.replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 32).replace(/-$/, "");
  return slug.length >= 3 ? slug : "";
}
