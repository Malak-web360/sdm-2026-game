import { randomInt } from "node:crypto";

function shuffle<T>(values: T[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}
export function mysteries() {
  const years = shuffle(["1873", "1842", "1896", "1815"]);
  const digits = shuffle("123456789".split("")).slice(0, 4);
  const hour = randomInt(1, 12);
  const minute = randomInt(1, 12) * 5;
  const colors = shuffle(["Amber", "Blue", "Ivory"]);
  const words = shuffle(["MOTH", "DUST", "VEIL", "WOLF", "BELL", "DAWN"]);
  const word = words[0];
  const titles: Record<string, string> = {
    M: "Moonlit",
    O: "Old",
    T: "Thorn",
    H: "Hollow",
    D: "Distant",
    U: "Under",
    S: "Silent",
    V: "Velvet",
    E: "Elder",
    I: "Ivory",
    L: "Lost",
    W: "Wild",
    F: "Forgotten",
    B: "Broken",
    A: "Ashen",
    N: "Night",
  };
  const lines = shuffle(
    [...word].map(
      (c, i) =>
        [
          i + 1,
          titles[c] + " " + ["House", "Wood", "River", "Tower"][i],
        ] as const,
    ),
  );
  return [
    {
      source: "Journal",
      lock: "Safe",
      search: "A botanist kept a record of every funeral.",
      story:
        "Four flowers lie pressed between the pages. A number is inked on each stem.",
      evidence: years.map((y, i) => y + "  ·  " + digits[i]).join(" / "),
      instruction:
        "The oldest rests first. Enter the four stem numbers in burial order.",
      hint: "Sort the years from earliest to latest, then read the digit beside each year.",
      keys: "1234567890",
      solution: years
        .map((y, i) => y + digits[i])
        .sort()
        .map((x) => x.slice(-1))
        .join(""),
    },
    {
      source: "Safe",
      lock: "Clock",
      search: "The safe is open. Something glints inside.",
      story:
        "A silver mirror holds the reflection of a clock. Its hands are frozen.",
      evidence:
        "Mirror time  " +
        String(hour).padStart(2, "0") +
        ":" +
        String(minute).padStart(2, "0"),
      instruction:
        "Set the real time on the clock. Use four digits, including a leading zero if needed.",
      hint: "Subtract the mirror time from 12:00. Write 12 instead of 00 for midnight.",
      keys: "1234567890",
      solution:
        String(11 - hour || 12).padStart(2, "0") +
        String(60 - minute).padStart(2, "0"),
    },
    {
      source: "Portrait",
      lock: "Switches",
      search: "The clock chimes. A painted gaze shifts toward you.",
      story:
        "The countess wears three stones, each etched with a different mark.",
      evidence: colors
        .map((c, i) => c + " = " + ["Sun", "Moon", "Star"][i])
        .join(" / "),
      instruction:
        "Press the coloured switches in this order. Moon, Star, Sun, Moon. A = Amber, B = Blue, I = Ivory.",
      hint: "Translate each mark into the first letter of its stone colour. The first and last switches match.",
      keys: "ABI",
      solution: [1, 2, 0, 1].map((i) => colors[i][0]).join(""),
    },
    {
      source: "Door",
      lock: "Books",
      search: "Power returns. Look where the corridor ends.",
      story:
        "Four titles are scratched into the wood. Each bears a shelf number.",
      evidence: lines.map(([i, title]) => i + " · " + title).join(" / "),
      instruction:
        "The first letter of each title turns a key. Read in shelf order from 1 to 4.",
      hint: "Put the titles in number order. Use only the first letter of the first word of each title.",
      keys: shuffle([...new Set(word + "AEILMNORST")]).join(""),
      solution: word,
    },
  ];
}
