import React from "react";
import Box from "@mui/material/Box";
import DragIndicator from "@mui/icons-material/DragIndicator";
import { ComponentOptions } from "app/pages/report-builder/builder/components/header/data";
import { ReportItemDragData } from "./context";

export const getComponentTypeLabel = (type: string) =>
  ComponentOptions.find((option) => option.value === type)?.label ?? type;

/**
 * The chip that follows the pointer while a component is dragged, named as in
 * the layers list. It turns grey while there's nowhere to drop.
 */
export const MoveDragPreview: React.FC<{
  data: ReportItemDragData;
  canDrop: boolean;
}> = ({ data, canDrop }) => (
  <Box
    data-testid="move-drag-preview"
    sx={{
      top: 0,
      left: 0,
      gap: "4px",
      height: "28px",
      display: "flex",
      padding: "0 10px 0 4px",
      fontSize: "12px",
      color: "#ffffff",
      borderRadius: "4px",
      alignItems: "center",
      position: "absolute",
      whiteSpace: "nowrap",
      pointerEvents: "none",
      bgcolor: canDrop ? "#3154F4" : "#59616A",
      boxShadow: "0 4px 12px 0 rgba(37, 44, 52, 0.25)",
      transition: "background-color 0.15s ease-in-out",
    }}
  >
    <DragIndicator sx={{ fontSize: "18px" }} />
    <span>
      {data.label} · {getComponentTypeLabel(data.itemType)}
    </span>
  </Box>
);
