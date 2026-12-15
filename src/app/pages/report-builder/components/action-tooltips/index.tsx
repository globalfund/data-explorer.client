import React from "react";
import Tooltip from "@mui/material/Tooltip";
import {
  ENTER_DELAY,
  ENTER_NEXT_DELAY,
  MODIFIER_KEYS,
  NEXT_WINDOW,
  findActionButton,
  getActionName,
} from "./utils";

// Shows the name of a Report Builder button in a tooltip when the pointer rests
// on it for about a second, or when it gets keyboard focus. One instance serves
// every button on the page, including those in modals and popovers, so a button
// only needs an accessible name: its visible text, or an aria-label when it only
// shows an icon.
//
// - data-tooltip="..." on a button sets its tooltip text when that should differ
//   from its accessible name.
// - data-no-action-tooltip on a button or any ancestor turns tooltips off there,
//   for example where a button already has its own MUI Tooltip.

type Source = "pointer" | "focus";

interface TipState {
  open: boolean;
  anchor: HTMLElement | null;
  text: string;
}

export const ActionTooltips: React.FC = () => {
  const [tip, setTip] = React.useState<TipState>({
    open: false,
    anchor: null,
    text: "",
  });

  React.useEffect(() => {
    let current: HTMLElement | null = null;
    let source: Source = "pointer";
    let visible = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastHiddenAt = 0;
    // A button that was clicked or dismissed with Escape stays quiet until the
    // pointer leaves it or it loses focus.
    let suppressed: HTMLElement | null = null;
    let hadKeyboardEvent = false;
    let removedTitle: { el: HTMLElement; title: string } | null = null;
    let observer: MutationObserver | null = null;

    const restoreTitle = () => {
      if (removedTitle) {
        removedTitle.el.setAttribute("title", removedTitle.title);
        removedTitle = null;
      }
    };

    const stopWatchingAnchor = () => {
      observer?.disconnect();
      observer = null;
    };

    const hide = () => {
      clearTimeout(timer);
      timer = undefined;
      if (visible) lastHiddenAt = Date.now();
      visible = false;
      current = null;
      restoreTitle();
      stopWatchingAnchor();
      setTip((prev) => (prev.open ? { ...prev, open: false } : prev));
    };

    const show = (el: HTMLElement) => {
      timer = undefined;
      const text = getActionName(el);
      if (!text || !el.isConnected) {
        hide();
        return;
      }
      visible = true;
      setTip({ open: true, anchor: el, text });
      // Hide the tooltip if its button leaves the page while it's showing.
      if (typeof MutationObserver !== "undefined") {
        observer = new MutationObserver(() => {
          if (current && !current.isConnected) hide();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };

    const arm = (el: HTMLElement, from: Source) => {
      const wasVisible = visible;
      hide();
      current = el;
      source = from;
      // A native title tooltip would show next to this one.
      const title = el.getAttribute("title");
      if (title) {
        removedTitle = { el, title };
        el.removeAttribute("title");
      }
      const recent = wasVisible || Date.now() - lastHiddenAt < NEXT_WINDOW;
      timer = setTimeout(
        () => show(el),
        recent ? ENTER_NEXT_DELAY : ENTER_DELAY,
      );
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      // A pressed button means a drag or a text selection is under way.
      if (e.buttons) return;
      const el = findActionButton(e.target);
      if (!el || el === current || el === suppressed) return;
      arm(el, "pointer");
    };

    const onPointerOut = (e: PointerEvent) => {
      const el = findActionButton(e.target);
      if (!el) return;
      const related = e.relatedTarget;
      if (related instanceof Node && el.contains(related)) return;
      if (el === suppressed) suppressed = null;
      if (el === current && source === "pointer") hide();
    };

    const onPointerDown = (e: PointerEvent) => {
      hadKeyboardEvent = false;
      const el = findActionButton(e.target);
      if (el) suppressed = el;
      if (current) hide();
    };

    const onFocusIn = (e: FocusEvent) => {
      if (!hadKeyboardEvent) return;
      const el = findActionButton(e.target);
      if (!el || el === suppressed) return;
      if (el === current) {
        source = "focus";
        return;
      }
      arm(el, "focus");
    };

    const onFocusOut = (e: FocusEvent) => {
      const el = findActionButton(e.target);
      if (!el) return;
      if (el === suppressed) suppressed = null;
      if (el === current && source === "focus") hide();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.altKey && !e.ctrlKey) hadKeyboardEvent = true;
      if (!current) return;
      if (e.key === "Escape" || e.key === "Esc") {
        const wasVisible = visible;
        suppressed = current;
        hide();
        // Escape closes only the tooltip, not the dialog or menu behind it.
        if (wasVisible) {
          e.stopPropagation();
          e.preventDefault();
        }
        return;
      }
      if (MODIFIER_KEYS.has(e.key)) return;
      // Typing elsewhere hides a tooltip the pointer left behind, and pressing
      // the focused button hides its tooltip, like a click does.
      if (
        source === "pointer" ||
        ((e.key === "Enter" || e.key === " ") &&
          document.activeElement === current)
      ) {
        suppressed = current;
        hide();
      }
    };

    // Also on window blur, which covers switching tabs or apps.
    const onHideAll = () => {
      if (current) hide();
    };

    // Capture, so handlers that stop propagation can't hide events from us,
    // and so Escape reaches us before a dialog's own Escape handler.
    const opts = { capture: true };
    document.addEventListener("pointerover", onPointerOver, opts);
    document.addEventListener("pointerout", onPointerOut, opts);
    document.addEventListener("pointerdown", onPointerDown, opts);
    document.addEventListener("focusin", onFocusIn, opts);
    document.addEventListener("focusout", onFocusOut, opts);
    document.addEventListener("dragstart", onHideAll, opts);
    window.addEventListener("keydown", onKeyDown, opts);
    window.addEventListener("blur", onHideAll);

    return () => {
      hide();
      document.removeEventListener("pointerover", onPointerOver, opts);
      document.removeEventListener("pointerout", onPointerOut, opts);
      document.removeEventListener("pointerdown", onPointerDown, opts);
      document.removeEventListener("focusin", onFocusIn, opts);
      document.removeEventListener("focusout", onFocusOut, opts);
      document.removeEventListener("dragstart", onHideAll, opts);
      window.removeEventListener("keydown", onKeyDown, opts);
      window.removeEventListener("blur", onHideAll);
    };
  }, []);

  return (
    // The tooltip is anchored to whichever button is active, not to its own
    // child. The text repeats the button's name, so it's left out of the
    // accessibility tree's description to avoid reading it twice.
    <Tooltip
      arrow
      describeChild
      disableInteractive
      disableFocusListener
      disableHoverListener
      disableTouchListener
      open={tip.open && Boolean(tip.anchor?.isConnected)}
      title={tip.text}
      placement="top"
      slotProps={{ popper: { anchorEl: tip.anchor, "aria-hidden": true } }}
    >
      <span aria-hidden style={{ display: "none" }} />
    </Tooltip>
  );
};
