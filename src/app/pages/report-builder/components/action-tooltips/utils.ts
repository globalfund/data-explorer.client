export const ENTER_DELAY = 1000;
// Once one tooltip has been shown, moving straight on to the next button shows
// its tooltip almost at once, so scanning a toolbar doesn't mean waiting at each.
export const ENTER_NEXT_DELAY = 100;
export const NEXT_WINDOW = 500;

const BUTTON_SELECTOR = 'button, [role="button"], a[href].MuiButtonBase-root';
const OPT_OUT_SELECTOR = "[data-no-action-tooltip]";
// Menu items, switches and the like are buttons in the DOM but not in what they
// do, and already show their label. Tabs are kept: the builder's panel tabs
// only show an icon.
const ACTION_ROLES = new Set(["button", "tab"]);
export const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta"]);

export const getActionName = (el: HTMLElement): string => {
  const explicit = el.getAttribute("data-tooltip");
  if (explicit !== null) return explicit.trim();

  const label = el.getAttribute("aria-label")?.trim();
  if (label) return label;

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  // innerText skips text that isn't rendered; jsdom only has textContent.
  const text = (el.innerText ?? el.textContent ?? "").replace(/\s+/g, " ");
  if (text.trim()) return text.trim();

  return el.getAttribute("title")?.trim() ?? "";
};

export const findActionButton = (
  target: EventTarget | null,
): HTMLElement | null => {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>(BUTTON_SELECTOR);
  if (!el) return null;
  const role = el.getAttribute("role");
  if (role && !ACTION_ROLES.has(role)) return null;
  // dnd-kit makes every drag surface a role="button" with a role description,
  // such as whole components on the canvas. Those aren't actions to name.
  if (el.tagName !== "BUTTON" && el.hasAttribute("aria-roledescription")) {
    return null;
  }
  if (el.closest(OPT_OUT_SELECTOR)) return null;
  return el;
};
