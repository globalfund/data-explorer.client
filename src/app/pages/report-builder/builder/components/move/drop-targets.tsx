import React from "react";
import Box from "@mui/material/Box";
import { useDroppable } from "@dnd-kit/react";
import { useStoreState } from "app/state/store/hooks";
import {
  canPlaceInCell,
  getReportItemLabel,
  isReportContainer,
} from "app/pages/report-builder/component-registry/move";
import {
  CANVAS_DROP_PRIORITY,
  CELL_DROP_PRIORITY,
  pointerOnlyCollision,
  REPORT_ITEM_DRAG_TYPE,
  ReportDropData,
  ReportItemDragData,
  useReportMove,
} from "./context";

/**
 * Makes a top-level block a drop target: dropping on its top half inserts the
 * component before it, on its bottom half after it.
 */
export const useCanvasDropTarget = (itemId: string, index: number) => {
  const data = React.useMemo<ReportDropData>(
    () => ({ kind: "canvas", index }),
    [index],
  );
  const { ref } = useDroppable({
    id: `canvas-${itemId}`,
    type: "report-canvas",
    accept: REPORT_ITEM_DRAG_TYPE,
    collisionDetector: pointerOnlyCollision,
    collisionPriority: CANVAS_DROP_PRIORITY,
    data,
  });
  return ref;
};

/** The line between canvas blocks where a dragged component will land. */
export const CanvasInsertionLine: React.FC<{
  position: "before" | "after";
}> = ({ position }) => (
  <Box
    aria-hidden
    data-testid={`insertion-line-${position}`}
    sx={{
      left: "-10px",
      right: "-10px",
      height: "3px",
      zIndex: 3,
      borderRadius: "2px",
      position: "absolute",
      bgcolor: "#3154F4",
      pointerEvents: "none",
      [position === "before" ? "top" : "bottom"]: "-7px",
    }}
  />
);

type CellAccept = Extract<
  NonNullable<Parameters<typeof useDroppable>[0]["accept"]>,
  (...args: any[]) => boolean
>;

/**
 * Grids, columns and dividers can't go in a cell, so a cell ignores them and
 * the block around it handles the drop instead.
 */
const acceptsCellItem: CellAccept = (source) =>
  source.type === REPORT_ITEM_DRAG_TYPE &&
  canPlaceInCell((source.data as ReportItemDragData).itemType);

/**
 * A grid or column cell that components can be dropped into. Dropping on a
 * filled cell swaps the two components.
 */
export const GridCellDropZone: React.FC<
  React.PropsWithChildren<{ containerId: string; index: number }>
> = ({ containerId, index, children }) => {
  const { target } = useReportMove();
  const data = React.useMemo<ReportDropData>(
    () => ({ kind: "cell", containerId, index }),
    [containerId, index],
  );
  const { ref } = useDroppable({
    id: `cell-${containerId}-${index}`,
    type: "report-cell",
    accept: acceptsCellItem,
    collisionDetector: pointerOnlyCollision,
    collisionPriority: CELL_DROP_PRIORITY,
    data,
  });

  const isTarget =
    target?.kind === "cell" &&
    target.containerId === containerId &&
    target.index === index;

  const occupantLabel = useStoreState((state) => {
    if (!isTarget) return null;
    const container = state.RBReportItemsState.items.find(
      (item) => item.id === containerId,
    );
    if (!isReportContainer(container)) return null;
    const cell = container.data.items[index];
    return cell && cell.type !== "unknown"
      ? getReportItemLabel(container.data.items, cell)
      : null;
  });

  return (
    <Box ref={ref} sx={{ width: "100%", height: "100%", position: "relative" }}>
      {children}
      {isTarget && (
        <Box
          aria-hidden
          data-testid="cell-drop-indicator"
          sx={{
            inset: 0,
            zIndex: 3,
            display: "flex",
            paddingTop: "8px",
            borderRadius: "4px",
            position: "absolute",
            // At the top, clear of the chip under the pointer.
            alignItems: "flex-start",
            pointerEvents: "none",
            justifyContent: "center",
            border: "2px solid #3154F4",
            bgcolor: "rgba(49, 84, 244, 0.12)",
          }}
        >
          <Box
            sx={{
              px: "10px",
              py: "4px",
              fontSize: "12px",
              color: "#ffffff",
              borderRadius: "4px",
              bgcolor: "#3154F4",
            }}
          >
            {occupantLabel ? `Swap with ${occupantLabel}` : "Drop here"}
          </Box>
        </Box>
      )}
    </Box>
  );
};
