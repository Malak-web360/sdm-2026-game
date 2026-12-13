// The bot receives only its own seat's view and returns a normal tile input.
export function botInput(target: number, ready: boolean, due: number, now: number) {
  if (ready || now < due) return undefined;
  return target;
}
