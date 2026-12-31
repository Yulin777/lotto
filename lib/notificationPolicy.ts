/**
 * Which inserted draws deserve a push (#108).
 *
 * A catch-up sync can insert several draws at once, and each one used to end
 * with its own `sendNotifications` run, all worded "Tonight's results are in".
 * A user back from a few days offline got a burst of pushes about last week.
 * Only the newest inserted draw is news; the older ones are computed silently.
 */
export function drawsToNotify(insertedDraws: readonly number[]): number[] {
  // The newest, not the last in the array: the callers happen to sort today, but
  // a future one passing page order would bring the burst back (#108).
  return insertedDraws.length === 0 ? [] : [Math.max(...insertedDraws)];
}

/** Whether the compute run for `drawNumber` should send notifications. */
export function shouldNotifyForDraw(insertedDraws: readonly number[], drawNumber: number): boolean {
  return drawsToNotify(insertedDraws).includes(drawNumber);
}
