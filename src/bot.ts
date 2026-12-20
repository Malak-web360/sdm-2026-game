// The basement player only receives shared evidence or its own search prompt.
export function botInput(step: number, evidence: string | undefined) {
  if (step % 2 === 1)
    return { action: "share", value: step === 1 ? "Safe" : "Door" };
  if (!evidence) return;
  const rows = evidence.split(" / ");
  if (step === 0 && rows.some((row) => row.startsWith("West")))
    return {
      action: "solve",
      value: ["West", "North", "East", "South"]
        .map((direction) => rows.find((row) => row.startsWith(direction))?.slice(-1))
        .join(""),
    };
  if (step === 0)
    return {
      action: "solve",
      value: rows
        .sort()
        .map((x) => x.slice(-1))
        .join(""),
    };
  if (rows[0].includes(" + "))
    return {
      action: "solve",
      value: ["Star", "Sun", "Moon", "Star"]
        .map((mark) => rows.find((row) => !row.includes(mark))?.[0])
        .join(""),
    };
  return {
    action: "solve",
    value: ["Moon", "Star", "Sun", "Moon"]
      .map((mark) => rows.find((x) => x.endsWith(mark))?.[0])
      .join(""),
  };
}
