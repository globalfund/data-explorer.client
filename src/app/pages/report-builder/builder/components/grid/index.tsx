import React from "react";
import Box from "@mui/material/Box";
import Close from "@mui/icons-material/Close";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import MoreVert from "@mui/icons-material/MoreVert";
import { useStoreActions, useStoreState } from "app/state/store/hooks";
import { ReportBuilderPageItemMenu } from "app/pages/report-builder/builder/components/item-menu";
import {
  RBReportItem,
  RBReportItemController,
  ReportItemOf,
} from "app/state/api/action-reducers/report-builder/sync";
import { ActionCreator } from "easy-peasy";
import { useClickOutsideEditor } from "app/hooks/useClickOutsideEditorComponent";
import ResizableGrid, { IGridItem } from "./resizable";
import { isEqual } from "lodash";
import { ReportItemContent } from "app/pages/report-builder/component-registry/content";
import {
  getReportItemLabel,
  isReportContainer,
} from "app/pages/report-builder/component-registry/move";
import { MoveHandle } from "app/pages/report-builder/builder/components/move/handle";
import { useReportMove } from "app/pages/report-builder/builder/components/move/context";
import { GridCellDropZone } from "app/pages/report-builder/builder/components/move/drop-targets";

const GridItem: React.FC<{
  item: RBReportItem;
  viewMode?: boolean;
  setSelectedController: ActionCreator<RBReportItemController>;
  parentItem: RBReportItem;
}> = ({ item, viewMode, setSelectedController, parentItem }) => {
  const selectedController = useStoreState(
    (state) => state.RBReportItemsControllerState.item,
  );

  const active = selectedController?.id === item.id;
  const { draggingId, movedId } = useReportMove();

  const containerSx = {
    width: "100%",
    height: "100%",
    "> div": {
      height: "100%",
      "> div": {
        height: "100%",
      },
    },
    border:
      active && !viewMode ? "0.5px solid #3154F4" : "0.5px solid transparent",
    borderRadius: "4px",
    overflow: "hidden",
  };

  const empty = (
    <Box
      onClick={() => {
        setSelectedController({
          id: item.id,
          type: "unknown",
          open: true,
          parent: {
            id: parentItem.id,
            type: parentItem.type as "grid" | "column",
            open: true,
          },
        });
      }}
      sx={{
        gap: "10px",
        width: "100%",
        height: "100%",
        display: "flex",
        cursor: "pointer",
        borderRadius: "4px",
        alignItems: "center",
        bgcolor: active ? "#F8F9FA" : "#d6ddfd",
        flexDirection: "row",
        position: "relative",
        padding: "10px",
        justifyContent: "flex-start",
        transition: "all 0.3s ease-in-out",
        border: `1px dashed #3154f4`,
      }}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path
          fill="#3154F4"
          d="M9 3.75C9.41421 3.75 9.75 4.08579 9.75 4.5V8.25H13.5C13.9142 8.25 14.25 8.58579 14.25 9C14.2499 9.4141 13.9141 9.75 13.5 9.75H9.75V13.5C9.74987 13.9141 9.41413 14.25 9 14.25C8.58595 14.2499 8.25013 13.914 8.25 13.5V9.75H4.5C4.08595 9.7499 3.75013 9.41404 3.75 9C3.75 8.58585 4.08587 8.2501 4.5 8.25H8.25V4.5C8.25 4.08585 8.58587 3.7501 9 3.75Z"
        />
      </svg>
      <Typography fontSize="16px" color="#3154f4">
        Click to add a component
      </Typography>
    </Box>
  );

  if (viewMode && item.type === "unknown") {
    return null;
  }

  if (item.type === "unknown") {
    return empty;
  }

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        position: "relative",
        borderRadius: "4px",
        opacity: draggingId === item.id ? 0.4 : 1,
        outline:
          movedId === item.id ? "2px solid #3154F4" : "2px solid transparent",
        outlineOffset: "1px",
        transition: "outline-color 0.4s ease-in-out, opacity 0.15s",
        "&:hover .rb-move-handle, &:focus-within .rb-move-handle": {
          opacity: 1,
        },
      }}
      onClick={() => {
        if (!viewMode) {
          setSelectedController({
            id: item.id,
            type: item.type,
            open: true,
            parent: {
              id: parentItem.id,
              type: parentItem.type as "grid" | "column",
              open: false,
            },
          });
        }
      }}
    >
      <Box sx={containerSx}>
        <ReportItemContent
          item={item}
          viewMode={viewMode}
          parent={{
            id: parentItem.id,
            type: parentItem.type as "grid" | "column",
          }}
        />
      </Box>
      {!viewMode && isReportContainer(parentItem) && (
        <MoveHandle
          itemId={item.id}
          itemType={item.type}
          label={getReportItemLabel(parentItem.data.items, item)}
          sx={{
            top: "4px",
            left: "4px",
            zIndex: 2,
            position: "absolute",
            bgcolor: "#ffffff",
            border: "1px solid #CFD4DA",
            opacity: active ? 1 : 0,
            transition: "opacity 0.15s",
            "&:hover": { bgcolor: "#F8F9FA" },
          }}
        />
      )}
    </Box>
  );
};

export const ReportBuilderPageGrid: React.FC<{
  id: string;
  columns: number;
  rows: number;
  viewMode?: boolean;
}> = ({ id, columns, rows, viewMode }) => {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);

  const setSelectedController = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.setItem,
  );

  const items = useStoreState((state) => state.RBReportItemsState.items);

  const selectedItem = items.find((i) => i.id === id) as ReportItemOf<
    "grid" | "column"
  >;

  const containerRef = React.useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = React.useState({
    width: 0,
    height: 0,
  });

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateContainerSize = (width: number, height: number) => {
      setContainerSize((current) => {
        if (current.width === width && current.height === height) {
          return current;
        }
        return { width, height };
      });
    };

    updateContainerSize(container.offsetWidth, container.offsetHeight);

    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        updateContainerSize(
          entry.borderBoxSize?.[0]?.inlineSize ?? entry.target.clientWidth,
          entry.borderBoxSize?.[0]?.blockSize ?? entry.target.clientHeight,
        );
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const editItem = useStoreActions(
    (actions) => actions.RBReportItemsState.editItem,
  );

  const removeItem = useStoreActions(
    (actions) => actions.RBReportItemsState.removeItem,
  );

  const handleMoreVertClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleDeleteItem = () => {
    removeItem(id);
    handleClose();
    setSelectedController({ id: "", type: null, open: false });
  };

  const gridReady = React.useMemo(
    () => selectedItem.data.items?.some((item) => item.type !== "unknown"),
    [selectedItem.data.items],
  );

  const clearSelectedController = useStoreActions(
    (actions) => actions.RBReportItemsControllerState.clearItem,
  );

  const gap = 10; // Gap between items in pixels

  const containerHeight = React.useMemo(() => {
    const verticalPadding =
      parseFloat(selectedItem?.options?.paddingTop?.replace("px", "") || "0") +
      parseFloat(
        selectedItem?.options?.paddingBottom?.replace("px", "") || "0",
      );

    const totalGap = gap * (rows - 1);
    return Math.max(0, containerSize.height - totalGap - verticalPadding);
  }, [
    containerSize.height,
    selectedItem?.options?.paddingTop,
    selectedItem?.options?.paddingBottom,
    rows,
  ]);

  const containerWidth = React.useMemo(() => {
    const horizontalPadding =
      parseFloat(selectedItem?.options?.paddingLeft?.replace("px", "") || "0") +
      parseFloat(selectedItem?.options?.paddingRight?.replace("px", "") || "0");
    const totalGap = gap * (columns - 1);
    return Math.max(0, containerSize.width - totalGap - horizontalPadding);
  }, [
    containerSize.width,
    columns,
    selectedItem?.options?.paddingLeft,
    selectedItem?.options?.paddingRight,
  ]);

  const [localGridItems, setLocalGridItems] = React.useState<IGridItem<any>[]>(
    [],
  );

  const setGridItems = (newGridItems: IGridItem<any>[]) => {
    if (!selectedItem) return;
    const updatedItems = selectedItem.data.items?.map((item, index) => {
      const updatedItem = newGridItems[index];
      if (updatedItem) {
        return {
          ...item,
          options: {
            ...item.options,
            width: updatedItem.width,
            height: updatedItem.height,
          },
        };
      }
      return item;
    });
    editItem({
      ...selectedItem,
      id: selectedItem.id,
      type: selectedItem.type as any,
      initialized: selectedItem.initialized || false,
      data: {
        ...selectedItem.data,
        items: updatedItems || [],
      },
    });
  };

  React.useEffect(() => {
    if (!selectedItem?.data?.items) return;
    const newGridItems =
      selectedItem.data.items?.map((item) => ({
        id: item.id,
        width: item?.options?.width || "100%",
        height: item?.options?.height || "100%",
      })) || [];

    if (!isEqual(newGridItems, localGridItems)) {
      setLocalGridItems(newGridItems);
    }
  }, [selectedItem?.data?.items]);

  useClickOutsideEditor({
    editorId: "grid-container",
    toolbarId: "rte-toolbar",
    modalId: "save-as-asset-modal",
    onOutsideClick: () => {
      clearSelectedController();
    },
  });

  return (
    <Box
      id="grid-container"
      sx={{
        width: selectedItem?.options?.width || "100%",
        height: selectedItem?.options?.height || "100%",
        display: "flex",
        position: "relative",
        flexDirection: "column",
        "&:hover": {
          ".top-right-actions": {
            display: "flex",
            height: "fit-content",
          },
        },
      }}
      ref={containerRef}
    >
      <ResizableGrid
        columns={columns}
        minWidth={"10%"}
        minHeight={"10%"}
        setGridItems={setLocalGridItems}
        setFinalGridItems={setGridItems}
        gridItems={localGridItems}
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: `10px`,
          boxSizing: "border-box",
          transition: "all 0.3s ease-in-out",
          ...selectedItem?.options,
          width: "100%",
          height: "100%",
        }}
        availableWidth={containerWidth}
        availableHeight={containerHeight}
        disabled={viewMode}
      >
        {(resizableItem, index) => {
          const item = selectedItem.data.items?.[index];
          const gridItem = (
            <GridItem
              item={item}
              viewMode={viewMode}
              setSelectedController={setSelectedController}
              parentItem={selectedItem}
            />
          );
          return (
            <Box
              key={index}
              sx={{
                width: `calc(${resizableItem?.width} - ${((columns - 1) * 10) / columns}px)`,
                height: `calc(${resizableItem?.height} - ${((rows - 1) * 10) / rows}px)`,
                minWidth: 0,
              }}
            >
              {viewMode ? (
                gridItem
              ) : (
                <GridCellDropZone containerId={selectedItem.id} index={index}>
                  {gridItem}
                </GridCellDropZone>
              )}
            </Box>
          );
        }}
      </ResizableGrid>

      {viewMode ? null : (
        <Box className="top-right-actions">
          {gridReady && (
            <React.Fragment>
              <IconButton onClick={handleMoreVertClick}>
                <MoreVert fontSize="small" />
              </IconButton>
              <ReportBuilderPageItemMenu
                itemId={id}
                anchorEl={anchorEl}
                deleteItem={handleDeleteItem}
                handleClose={() => setAnchorEl(null)}
              />
            </React.Fragment>
          )}
          {!gridReady && (
            <IconButton onClick={handleDeleteItem}>
              <Close fontSize="small" htmlColor="#ea1541" />
            </IconButton>
          )}
        </Box>
      )}
    </Box>
  );
};
