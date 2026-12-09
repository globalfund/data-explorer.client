import React from "react";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import type { DragDropEventHandlers } from "@dnd-kit/react";
import { useStoreActions, useStoreState } from "app/state/store/hooks";
import {
  findReportItem,
  ReportMoveTarget,
  resolveReportItemMove,
} from "app/pages/report-builder/component-registry/move";
import {
  isSameMoveTarget,
  moveHandleId,
  MOVE_INSTRUCTIONS_ID,
  REPORT_ITEM_DRAG_TYPE,
  ReportDropData,
  ReportItemDragData,
  ReportMoveContext,
  ReportMoveContextValue,
} from "./context";
import { MoveDragPreview } from "./preview";

type DragOperation = Parameters<
  NonNullable<DragDropEventHandlers["onDragMove"]>
>[0]["operation"];

const MOVED_HIGHLIGHT_MS = 1600;
const FOCUS_CLAIM_MS = 1000;

/**
 * Lets components be dragged around the report: between canvas positions,
 * into and out of grid and column cells, and between cells. Nothing changes
 * until a valid drop, so a cancelled drag or a drop elsewhere leaves the
 * report as it was.
 */
export const ReportMoveProvider: React.FC<React.PropsWithChildren> = ({
  children,
}) => {
  const items = useStoreState((state) => state.RBReportItemsState.items);
  const selected = useStoreState(
    (state) => state.RBReportItemsControllerState.item,
  );
  const moveItemAction = useStoreActions(
    (actions) => actions.RBReportItemsState.moveItem,
  );
  const setSelected = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.setItem,
  );
  const clearSelected = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.clearItem,
  );

  // Drag events fire outside React's render cycle, so read the latest state.
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const selectedRef = React.useRef(selected);
  selectedRef.current = selected;
  const focusClaimRef = React.useRef<{ itemId: string; until: number } | null>(
    null,
  );
  const claimFocus = React.useCallback((itemId: string) => {
    const claim = focusClaimRef.current;
    return claim?.itemId === itemId && Date.now() < claim.until;
  }, []);

  const [drag, setDrag] = React.useState<{
    draggingId: string | null;
    target: ReportMoveTarget | null;
  }>({ draggingId: null, target: null });
  const [movedId, setMovedId] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState("");

  React.useEffect(() => {
    if (!movedId) return;
    const timeout = window.setTimeout(
      () => setMovedId(null),
      MOVED_HIGHLIGHT_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [movedId]);

  const moveItem = React.useCallback<ReportMoveContextValue["moveItem"]>(
    (itemId, target, options = {}) => {
      const result = resolveReportItemMove(itemsRef.current, itemId, target);
      if (result.status !== "moved") return false;
      moveItemAction({ itemId, target });

      // Keep the settings panel on the selected component, wherever it is now.
      const current = selectedRef.current;
      if (current?.id) {
        const found = findReportItem(result.items, current.id);
        if (!found) {
          clearSelected();
        } else if (found.location.kind === "canvas") {
          if (current.parent) setSelected({ ...current, parent: null });
        } else if (current.parent?.id !== found.location.containerId) {
          setSelected({
            ...current,
            parent: {
              id: found.location.containerId,
              type: found.location.containerType,
              open: false,
            },
          });
        }
      }

      setMovedId(itemId);
      if (options.announcement) setAnnouncement(options.announcement);
      if (options.focusHandle) {
        // A handle that remounts where the component lands claims focus
        // itself. One that stays mounted (a reorder on the canvas) is
        // focused here.
        focusClaimRef.current = {
          itemId,
          until: Date.now() + FOCUS_CLAIM_MS,
        };
        window.requestAnimationFrame(() => {
          const handle = document.getElementById(moveHandleId(itemId));
          handle?.focus();
          handle?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
        });
      }
      return true;
    },
    [moveItemAction, setSelected, clearSelected],
  );

  /** The move a drop here would make, or null if it would change nothing. */
  const resolveDropTarget = (
    operation: DragOperation,
  ): ReportMoveTarget | null => {
    const { source, target, position } = operation;
    if (!source || !target || source.type !== REPORT_ITEM_DRAG_TYPE) {
      return null;
    }
    const drop = target.data as ReportDropData | undefined;
    if (!drop) return null;

    let moveTarget: ReportMoveTarget;
    if (drop.kind === "cell") {
      moveTarget = {
        kind: "cell",
        containerId: drop.containerId,
        index: drop.index,
      };
    } else {
      // The top half of a block inserts before it, the bottom half after.
      const rect = target.element?.getBoundingClientRect();
      const before = !rect || position.current.y < rect.top + rect.height / 2;
      moveTarget = {
        kind: "canvas",
        index: before ? drop.index : drop.index + 1,
      };
    }

    const { itemId } = source.data as ReportItemDragData;
    return resolveReportItemMove(itemsRef.current, itemId, moveTarget)
      .status === "moved"
      ? moveTarget
      : null;
  };

  const updateDropTarget = (operation: DragOperation) => {
    const target = resolveDropTarget(operation);
    setDrag((current) =>
      isSameMoveTarget(current.target, target)
        ? current
        : { ...current, target },
    );
  };

  const value = React.useMemo<ReportMoveContextValue>(
    () => ({ ...drag, movedId, moveItem, claimFocus }),
    [drag, movedId, moveItem, claimFocus],
  );

  return (
    <ReportMoveContext.Provider value={value}>
      <DragDropProvider
        onDragStart={({ operation }) => {
          const data = operation.source?.data as ReportItemDragData | undefined;
          setDrag({ draggingId: data?.itemId ?? null, target: null });
        }}
        onDragOver={({ operation }) => updateDropTarget(operation)}
        onDragMove={({ operation }) => updateDropTarget(operation)}
        onDragEnd={({ operation, canceled }) => {
          const target = canceled ? null : resolveDropTarget(operation);
          const data = operation.source?.data as ReportItemDragData | undefined;
          setDrag({ draggingId: null, target: null });
          if (target && data) moveItem(data.itemId, target);
        }}
      >
        {children}
        <DragOverlay dropAnimation={null}>
          {(source) =>
            source.type === REPORT_ITEM_DRAG_TYPE ? (
              <MoveDragPreview
                data={source.data as ReportItemDragData}
                canDrop={!!drag.target}
              />
            ) : null
          }
        </DragOverlay>
      </DragDropProvider>
      <Box id={MOVE_INSTRUCTIONS_ID} sx={visuallyHidden}>
        Press Enter to choose where to move this component. With a mouse, drag
        it onto the report or into a grid or column cell.
      </Box>
      <Box role="status" aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </ReportMoveContext.Provider>
  );
};
