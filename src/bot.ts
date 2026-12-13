// The basement player only receives shared evidence or its own search prompt.
export function botInput(step: number, evidence: string | undefined) {
  if (step % 2 === 1)
    return { action: "share", value: step === 1 ? "Safe" : "Door" };
  if (!evidence) return;
  const rows = evidence.split(" / ");
  if (step === 0)
    return {
      action: "solve",
      value: rows
        .sort()
        .map((x) => x.slice(-1))
        .join(""),
    };
  return {
    action: "solve",
    value: ["Moon", "Star", "Sun", "Moon"]
      .map((mark) => rows.find((x) => x.endsWith(mark))?.[0])
      .join(""),
  };
}
