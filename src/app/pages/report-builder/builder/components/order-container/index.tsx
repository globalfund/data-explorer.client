import React from "react";
import Box from "@mui/material/Box";
import { useStoreState } from "app/state/store/hooks";
import { RBReportItem } from "app/state/api/action-reducers/report-builder/sync";
import { MoveHandle } from "app/pages/report-builder/builder/components/move/handle";
import { useReportMove } from "app/pages/report-builder/builder/components/move/context";
import {
  CanvasInsertionLine,
  useCanvasDropTarget,
} from "app/pages/report-builder/builder/components/move/drop-targets";

interface ItemComponentProps {
  item: RBReportItem;
  index: number;
  /** The layer name, e.g. "Chart1". */
  label: string;
  isLast: boolean;
  children: React.ReactNode;
}

/** A top-level block on the canvas, with its move handle on the left. */
export const ItemComponent = (props: ItemComponentProps) => {
  const { item, index, label, isLast, children: content } = props;
  const { id } = item;

  const selectedController = useStoreState(
    (state) => state.RBReportItemsControllerState.item,
  );
  const active =
    selectedController?.id === id || selectedController?.parent?.id === id;

  const { draggingId, target, movedId } = useReportMove();
  const dropRef = useCanvasDropTarget(id, index);

  const lineBefore = target?.kind === "canvas" && target.index === index;
  const lineAfter =
    isLast && target?.kind === "canvas" && target.index === index + 1;

  return (
    <Box
      ref={dropRef}
      id={`container-${id}`}
      className="order-item-container"
      data-dragging={draggingId === id}
      sx={{
        width: "100%",
        position: "relative",
        borderRadius: "4px",
        opacity: draggingId === id ? 0.5 : 1,
        border: active ? "0.5px solid #3154F4" : "0.5px solid transparent",
        outline: movedId === id ? "2px solid #3154F4" : "2px solid transparent",
        outlineOffset: "2px",
        transition: "outline-color 0.4s ease-in-out, opacity 0.15s",
      }}
    >
      {lineBefore && <CanvasInsertionLine position="before" />}
      <Box
        id={`item-${id}`}
        className="drag-indicator"
        sx={{
          top: 0,
          zIndex: 1,
          left: "-26px",
          height: "100%",
          display: "flex",
          position: "absolute",
          alignItems: "center",
        }}
      >
        <MoveHandle itemId={id} itemType={item.type} label={label} />
      </Box>
      {content}
      {lineAfter && <CanvasInsertionLine position="after" />}
    </Box>
  );
};
