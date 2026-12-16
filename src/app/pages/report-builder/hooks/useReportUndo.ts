import React from "react";
import {
  useStore,
  useStoreActions,
  useStoreState,
} from "app/state/store/hooks";
import {
  RBReportItem,
  RBReportUndoEntry,
} from "app/state/api/action-reducers/report-builder/sync";

export const isMacPlatform = () =>
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);

/** The undo shortcut as people on this platform know it: ⌘Z or Ctrl+Z. */
export const undoShortcutLabel = () => (isMacPlatform() ? "⌘Z" : "Ctrl+Z");

const isRestored = (items: RBReportItem[], entry: RBReportUndoEntry) => {
  const { item, parent } = entry;
  if (!parent) return items.some((i) => i.id === item.id);
  const container = items.find((i) => i.id === parent.id);
  if (container?.type !== "grid" && container?.type !== "column") return false;
  return container.data.items.some(
    (cell) => cell?.id === item.id && cell.type === item.type,
  );
};

/**
 * Undo in the open report: whether there's anything to undo, and undoing the
 * last of it. Only deletions can be undone for now.
 */
export const useReportUndo = () => {
  const store = useStore();
  const canUndo = useStoreState(
    (state) => state.RBReportItemsState.undoStack.length > 0,
  );
  const undoLast = useStoreActions(
    (actions) => actions.RBReportItemsState.undo,
  );
  const setSelected = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.setItem,
  );

  /** Returns whether there was anything to undo. */
  const undo = React.useCallback(() => {
    const stack = store.getState().RBReportItemsState.undoStack;
    const entry = stack[stack.length - 1];
    if (!entry) return false;
    undoLast();
    // Select what came back, so it's clear what the undo did.
    if (isRestored(store.getState().RBReportItemsState.items, entry)) {
      setSelected({
        id: entry.item.id,
        type: entry.item.type,
        open: true,
        ...(entry.parent ? { parent: { ...entry.parent, open: false } } : {}),
      });
    }
    return true;
  }, [store, undoLast, setSelected]);

  return { canUndo, undo };
};
