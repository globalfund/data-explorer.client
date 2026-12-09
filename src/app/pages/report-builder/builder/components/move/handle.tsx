import React from "react";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ButtonBase from "@mui/material/ButtonBase";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import { SxProps, Theme } from "@mui/material/styles";
import DragIndicator from "@mui/icons-material/DragIndicator";
import { PointerSensor, useDraggable } from "@dnd-kit/react";
import { useStoreState } from "app/state/store/hooks";
import { RBReportItemTypes } from "app/state/api/action-reducers/report-builder/sync";
import {
  listReportItemMoveOptions,
  ReportMoveOption,
} from "app/pages/report-builder/component-registry/move";
import {
  moveHandleId,
  MOVE_INSTRUCTIONS_ID,
  REPORT_ITEM_DRAG_TYPE,
  ReportItemDragData,
  useReportMove,
} from "./context";

/** What a move menu option does, in words. */
export const describeMoveOption = (
  option: ReportMoveOption,
): { primary: string; secondary?: string } => {
  switch (option.kind) {
    case "canvas":
      return { primary: option.direction === "up" ? "Move up" : "Move down" };
    case "out":
      return {
        primary: `Out of ${option.containerLabel}, ${
          option.position === "before" ? "above" : "below"
        } it`,
      };
    case "cell":
      return {
        primary:
          option.containerType === "grid"
            ? `${option.containerLabel} · Row ${option.row}, column ${option.column}`
            : `${option.containerLabel} · Column ${option.column}`,
        secondary: option.occupantLabel
          ? `Swap with ${option.occupantLabel}`
          : "Empty cell",
      };
  }
};

// Only the pointer drags; with the keyboard, the handle opens the move menu.
const HANDLE_SENSORS = [PointerSensor];

const subheaderSx: SxProps<Theme> = {
  lineHeight: "28px",
  fontSize: "12px",
  color: "#59616A",
  bgcolor: "#ffffff",
};

/**
 * Lists every place a component can move to, so it can be moved with the
 * keyboard: arrow keys pick a place and Enter moves it there.
 */
export const MoveMenu: React.FC<{
  itemId: string;
  label: string;
  anchorEl: HTMLElement | null;
  onClose: () => void;
}> = ({ itemId, label, anchorEl, onClose }) => {
  const items = useStoreState((state) => state.RBReportItemsState.items);
  const { moveItem } = useReportMove();
  const open = Boolean(anchorEl);

  const options = React.useMemo(
    () => (open ? listReportItemMoveOptions(items, itemId) : []),
    [open, items, itemId],
  );
  const onReport = options.filter((option) => option.kind !== "cell");
  const intoCells = options.filter((option) => option.kind === "cell");

  const renderOption = (option: ReportMoveOption) => {
    const { primary, secondary } = describeMoveOption(option);
    return (
      <MenuItem
        key={JSON.stringify(option.target)}
        onClick={() => {
          onClose();
          const swap =
            option.kind === "cell" && option.occupantLabel
              ? `, swapped with ${option.occupantLabel}`
              : "";
          moveItem(itemId, option.target, {
            focusHandle: true,
            announcement: `${label} moved: ${primary}${swap}.`,
          });
        }}
      >
        <ListItemText
          primary={primary}
          secondary={secondary}
          slotProps={{
            primary: { fontSize: "14px" },
            secondary: { fontSize: "12px" },
          }}
        />
      </MenuItem>
    );
  };

  return (
    <Menu
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      disableScrollLock
      // React bubbles clicks out of the portal to the component around the
      // handle, which would select it again with its old parent.
      onClick={(event) => event.stopPropagation()}
      slotProps={{
        paper: { sx: { maxHeight: "420px", minWidth: "260px" } },
        list: { "aria-label": `Move ${label}`, dense: true },
      }}
    >
      {onReport.length > 0 && (
        <ListSubheader sx={subheaderSx}>On the report</ListSubheader>
      )}
      {onReport.map(renderOption)}
      {intoCells.length > 0 && (
        <ListSubheader sx={subheaderSx}>Into a grid or column</ListSubheader>
      )}
      {intoCells.map(renderOption)}
      {options.length === 0 && (
        <MenuItem disabled>There's nowhere else to move it</MenuItem>
      )}
    </Menu>
  );
};

/**
 * Drag this to move a component, or press it (Enter with the keyboard) to pick
 * where to move it from a menu.
 */
export const MoveHandle: React.FC<{
  itemId: string;
  itemType: RBReportItemTypes;
  label: string;
  sx?: SxProps<Theme>;
}> = ({ itemId, itemType, label, sx }) => {
  const ref = React.useRef<HTMLButtonElement>(null);
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null);
  const { claimFocus } = useReportMove();

  // After a move from the menu, keep focus on the component that moved.
  React.useEffect(() => {
    if (claimFocus(itemId)) ref.current?.focus();
  }, [claimFocus, itemId]);

  const data = React.useMemo<ReportItemDragData>(
    () => ({ itemId, itemType, label }),
    [itemId, itemType, label],
  );

  const { isDragSource } = useDraggable({
    id: `move-${itemId}`,
    type: REPORT_ITEM_DRAG_TYPE,
    element: ref,
    handle: ref,
    data,
    sensors: HANDLE_SENSORS,
  });

  return (
    <React.Fragment>
      <ButtonBase
        ref={ref}
        id={moveHandleId(itemId)}
        className="rb-move-handle"
        data-testid={moveHandleId(itemId)}
        aria-label={`Move ${label}`}
        aria-haspopup="menu"
        aria-expanded={anchorEl ? "true" : undefined}
        aria-describedby={MOVE_INSTRUCTIONS_ID}
        title="Drag to move, or click to choose where"
        onClick={(event) => {
          event.stopPropagation();
          setAnchorEl(event.currentTarget);
        }}
        sx={[
          {
            width: "22px",
            height: "28px",
            color: "#373D43",
            borderRadius: "4px",
            touchAction: "none",
            cursor: isDragSource ? "grabbing" : "grab",
            "&:hover": { bgcolor: "#E9ECEF" },
            "&.Mui-focusVisible": {
              opacity: 1,
              outline: "2px solid #3154F4",
              outlineOffset: "1px",
            },
          },
          ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
        ]}
      >
        <DragIndicator fontSize="small" />
      </ButtonBase>
      <MoveMenu
        itemId={itemId}
        label={label}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
      />
    </React.Fragment>
  );
};
