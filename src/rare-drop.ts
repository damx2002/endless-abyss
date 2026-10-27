import { qualities, type Item } from "./game";
export const RARE_DROP_DURATION = 4000;
// UI-only state. No battle state or saved data is touched by notification timers.
export function createRareDropNotice(
  element: Pick<HTMLElement, "hidden" | "className" | "textContent">,
  schedule: (
    callback: () => void,
    ms: number,
  ) => number = window.setTimeout.bind(window),
  cancel: (handle: number) => void = window.clearTimeout.bind(window),
) {
  let timer: number | undefined;
  let generation = 0;
  return (item: Pick<Item, "quality" | "name">) => {
    if (item.quality !== 3 && item.quality !== 4) return;
    if (timer !== undefined) cancel(timer);
    const current = ++generation;
    element.hidden = false;
    element.className = `rare-drop q${item.quality}`;
    element.textContent = `✦ ${qualities[item.quality]}降臨！${item.name}`;
    timer = schedule(() => {
      if (current !== generation) return;
      element.hidden = true;
      element.textContent = "";
      timer = undefined;
    }, RARE_DROP_DURATION);
  };
}
