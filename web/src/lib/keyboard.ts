/**
 * True for an Enter press meant for the page, false for one that confirms text
 * in an input method editor (Japanese, Chinese, Korean). Safari can report
 * `isComposing: false` for that key press, so keyCode 229 is checked as well.
 */
export function isPlainEnter(
  event: Pick<KeyboardEvent, "key" | "isComposing" | "keyCode">,
): boolean {
  return event.key === "Enter" && !event.isComposing && event.keyCode !== 229;
}
