import React from "react";
import { useStore, useStoreActions } from "app/state/store/hooks";
import { useReportUndo } from "app/pages/report-builder/hooks/useReportUndo";

const TYPING_ROLES = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "spinbutton",
]);
const EDITABLE_SELECTOR = '[contenteditable]:not([contenteditable="false"])';
// Keys pressed in a dialog, menu or popover belong to it, not to the canvas.
const OVERLAY_SELECTOR =
  '.MuiModal-root, [role="dialog"], [role="menu"], [role="listbox"]';
const OPEN_MODAL_SELECTOR = ".MuiModal-root:not(.MuiModal-hidden)";

/** Whether keys pressed in this element go into text the user is writing. */
export const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  if (target.isContentEditable || target.closest(EDITABLE_SELECTOR)) {
    return true;
  }
  const role = target.getAttribute("role");
  return role !== null && TYPING_ROLES.has(role);
};

const isOverlayActive = (target: EventTarget | null) =>
  (target instanceof Element && !!target.closest(OVERLAY_SELECTOR)) ||
  !!document.querySelector(OPEN_MODAL_SELECTOR);

/**
 * Report editor shortcuts: Delete or Backspace deletes the selected component,
 * and Ctrl+Z (⌘Z on a Mac) undoes the last deletion. Neither applies while the
 * user is typing in a field or a text component, which keep their own
 * Backspace and undo, or while a dialog or menu is open.
 */
export const useReportEditorShortcuts = (enabled = true) => {
  const store = useStore();
  const { undo } = useReportUndo();
  const removeItem = useStoreActions(
    (actions) => actions.RBReportItemsState.removeItem,
  );
  const deleteGridItem = useStoreActions(
    (actions) => actions.RBReportItemsState.deleteGridItem,
  );
  const setSelected = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.setItem,
  );

  React.useEffect(() => {
    if (!enabled) return;

    /** Returns whether there was a component to delete. */
    const deleteSelected = () => {
      const state = store.getState();
      const selected = state.RBReportItemsControllerState.item;
      if (!selected?.id) return false;
      const items = state.RBReportItemsState.items;

      if (selected.parent?.id) {
        const container = items.find((i) => i.id === selected.parent?.id);
        if (container?.type !== "grid" && container?.type !== "column") {
          return false;
        }
        const cell = container.data.items.find((c) => c?.id === selected.id);
        // An empty cell has nothing in it to delete.
        if (!cell || cell.type === "unknown") return false;
        deleteGridItem({ gridId: container.id, itemId: selected.id });
      } else {
        if (!items.some((i) => i.id === selected.id)) return false;
        removeItem(selected.id);
      }
      setSelected({ id: "", type: null, open: false });
      return true;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (isTypingTarget(event.target) || isOverlayActive(event.target)) {
        return;
      }

      const { key, ctrlKey, metaKey, altKey, shiftKey } = event;
      if (
        (key === "Delete" || key === "Backspace") &&
        !ctrlKey &&
        !metaKey &&
        !altKey
      ) {
        if (!event.repeat && deleteSelected()) event.preventDefault();
        return;
      }
      if ((ctrlKey || metaKey) && !shiftKey && !altKey) {
        if (key.toLowerCase() === "z" && undo()) event.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, store, undo, removeItem, deleteGridItem, setSelected]);
};
