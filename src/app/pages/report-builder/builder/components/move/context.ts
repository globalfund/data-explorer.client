import React from "react";
import type { UseDroppableInput } from "@dnd-kit/react";
import { RBReportItemTypes } from "app/state/api/action-reducers/report-builder/sync";
import { ReportMoveTarget } from "app/pages/report-builder/component-registry/move";

/** The drag type of every component that can be moved on the canvas. */
export const REPORT_ITEM_DRAG_TYPE = "report-item";

/** Cells sit inside canvas blocks and must win when the pointer is on one. */
export const CANVAS_DROP_PRIORITY = 1;
export const CELL_DROP_PRIORITY = 3;

export interface ReportItemDragData {
  itemId: string;
  itemType: RBReportItemTypes;
  label: string;
}

export type ReportDropData =
  | { kind: "canvas"; index: number }
  | { kind: "cell"; containerId: string; index: number };

type CollisionDetector = NonNullable<UseDroppableInput["collisionDetector"]>;

/**
 * Drop targets only count when the pointer is over them, so a large dragged
 * component never lands somewhere the pointer isn't.
 */
export const pointerOnlyCollision: CollisionDetector = ({
  dragOperation,
  droppable,
}) => {
  const point = dragOperation.position.current;
  if (!point || !droppable.shape?.containsPoint(point)) return null;
  // 2 is CollisionType.PointerIntersection.
  return { id: droppable.id, value: 1, type: 2, priority: 2 };
};

export const moveHandleId = (itemId: string) => `move-handle-${itemId}`;
export const MOVE_INSTRUCTIONS_ID = "rb-move-instructions";

export interface ReportMoveContextValue {
  /** The component being dragged. */
  draggingId: string | null;
  /** Where the dragged component would land, or null if not on a valid spot. */
  target: ReportMoveTarget | null;
  /** The component that just moved, highlighted for a moment. */
  movedId: string | null;
  /**
   * Moves a component and keeps the selection on it. Returns false when the
   * move is invalid or changes nothing.
   */
  moveItem: (
    itemId: string,
    target: ReportMoveTarget,
    options?: { focusHandle?: boolean; announcement?: string },
  ) => boolean;
  /**
   * True when this component's handle should take focus as it mounts: just
   * after a move from the keyboard menu, which remounts it where it lands.
   */
  claimFocus: (itemId: string) => boolean;
}

export const ReportMoveContext = React.createContext<ReportMoveContextValue>({
  draggingId: null,
  target: null,
  movedId: null,
  moveItem: () => false,
  claimFocus: () => false,
});

export const useReportMove = () => React.useContext(ReportMoveContext);

export const isSameMoveTarget = (
  a: ReportMoveTarget | null,
  b: ReportMoveTarget | null,
): boolean => {
  if (!a || !b) return a === b;
  if (a.kind === "canvas" && b.kind === "canvas") return a.index === b.index;
  if (a.kind === "cell" && b.kind === "cell") {
    return a.containerId === b.containerId && a.index === b.index;
  }
  return false;
};
