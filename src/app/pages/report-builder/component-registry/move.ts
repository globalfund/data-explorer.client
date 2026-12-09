import {
  RBReportItem,
  RBReportItemTypes,
  ReportItemOf,
} from "app/state/api/action-reducers/report-builder/sync";
import {
  createReportItem,
  createUnknownItem,
  isCreatableReportItemType,
} from "./model";

export type ReportContainerType = "grid" | "column";
type ReportContainer = ReportItemOf<ReportContainerType>;

/** Component types a grid or column cell can hold. */
export const CELL_ITEM_TYPES: readonly RBReportItemTypes[] = [
  "text",
  "chart",
  "table",
  "image",
  "kpi_box",
];

export const canPlaceInCell = (type: RBReportItemTypes): boolean =>
  CELL_ITEM_TYPES.includes(type);

export const isReportContainer = (
  item: RBReportItem | undefined | null,
): item is ReportContainer => item?.type === "grid" || item?.type === "column";

/** Where a component sits: on the report canvas, or in a grid or column cell. */
export type ReportItemLocation =
  | { kind: "canvas"; index: number }
  | {
      kind: "cell";
      containerId: string;
      containerType: ReportContainerType;
      index: number;
    };

/**
 * Where to move a component. A canvas index is an insertion point between the
 * report's top-level items, counted before the move: 0 puts the component
 * first and `items.length` puts it last. A cell target names the container and
 * the cell's index in it; a filled cell swaps its component with the moved one.
 */
export type ReportMoveTarget =
  | { kind: "canvas"; index: number }
  | { kind: "cell"; containerId: string; index: number };

export type ReportMoveResult =
  | { status: "invalid" }
  | { status: "unchanged"; location: ReportItemLocation }
  | {
      status: "moved";
      items: RBReportItem[];
      location: ReportItemLocation;
    };

export const findReportItem = (
  items: RBReportItem[],
  id: string,
): { item: RBReportItem; location: ReportItemLocation } | null => {
  for (const [index, item] of items.entries()) {
    if (item.id === id) {
      return { item, location: { kind: "canvas", index } };
    }
    if (isReportContainer(item)) {
      const cellIndex = item.data.items.findIndex((cell) => cell?.id === id);
      if (cellIndex !== -1) {
        return {
          item: item.data.items[cellIndex],
          location: {
            kind: "cell",
            containerId: item.id,
            containerType: item.type,
            index: cellIndex,
          },
        };
      }
    }
  }
  return null;
};

/**
 * Sizes a component for a cell. A cell's size lives on whatever fills it, so
 * the component takes the width and height of the cell it replaces and keeps
 * every other option.
 */
const sizeForCell = (
  item: RBReportItem,
  cell: Pick<RBReportItem, "options">,
): RBReportItem =>
  ({
    ...item,
    options: {
      ...item.options,
      width: cell.options?.width ?? "100%",
      height: cell.options?.height ?? "100%",
    },
  }) as RBReportItem;

/** Sizes a component that leaves a cell as a full-width canvas block. */
const sizeForCanvas = (item: RBReportItem): RBReportItem => {
  if (!isCreatableReportItemType(item.type)) return item;
  const defaults = createReportItem(item.type, { context: "report" }).options;
  const options: Record<string, any> = {
    ...item.options,
    width: defaults?.width ?? "100%",
    height: defaults?.height ?? item.options?.height,
  };
  if (item.type === "image") {
    // An image keeps its canvas height in imgNormHeight while it is in a cell.
    const height = item.options?.imgNormHeight ?? defaults?.height;
    options.height = height;
    options.imgNormHeight = height;
  }
  return { ...item, options } as RBReportItem;
};

/** The empty cell a component leaves behind, the same size as the cell. */
const emptyCellFor = (item: RBReportItem): RBReportItem =>
  createUnknownItem(
    item.options?.width ?? "100%",
    item.options?.height ?? "100%",
  );

const withCells = (
  container: ReportContainer,
  replace: (cells: RBReportItem[]) => void,
): ReportContainer => {
  const cells = [...container.data.items];
  replace(cells);
  return {
    ...container,
    data: { ...container.data, items: cells },
  } as ReportContainer;
};

/**
 * Works out the report after moving a component. Content, data mappings,
 * filters and styling travel with the component; only its width and height
 * change to fit where it lands.
 */
export const resolveReportItemMove = (
  items: RBReportItem[],
  itemId: string,
  target: ReportMoveTarget,
): ReportMoveResult => {
  const found = findReportItem(items, itemId);
  if (!found || found.item.type === "unknown") return { status: "invalid" };
  const { item, location: from } = found;

  if (target.kind === "canvas") {
    const { index } = target;
    if (!Number.isInteger(index) || index < 0 || index > items.length) {
      return { status: "invalid" };
    }

    if (from.kind === "canvas") {
      if (index === from.index || index === from.index + 1) {
        return { status: "unchanged", location: from };
      }
      const next = [...items];
      next.splice(from.index, 1);
      const insertAt = index > from.index ? index - 1 : index;
      next.splice(insertAt, 0, item);
      return {
        status: "moved",
        items: next,
        location: { kind: "canvas", index: insertAt },
      };
    }

    const next = items.map((entry) =>
      entry.id === from.containerId && isReportContainer(entry)
        ? withCells(entry, (cells) => {
            cells[from.index] = emptyCellFor(item);
          })
        : entry,
    );
    next.splice(index, 0, sizeForCanvas(item));
    return {
      status: "moved",
      items: next,
      location: { kind: "canvas", index },
    };
  }

  const container = items.find((entry) => entry.id === target.containerId);
  if (!isReportContainer(container) || !canPlaceInCell(item.type)) {
    return { status: "invalid" };
  }
  const cell = Number.isInteger(target.index)
    ? container.data.items[target.index]
    : undefined;
  if (!cell) return { status: "invalid" };

  const to: ReportItemLocation = {
    kind: "cell",
    containerId: container.id,
    containerType: container.type,
    index: target.index,
  };
  if (cell.id === item.id) return { status: "unchanged", location: to };

  const occupant = cell.type === "unknown" ? null : cell;

  if (from.kind === "canvas") {
    const next = items.map((entry) =>
      entry.id === container.id
        ? withCells(container, (cells) => {
            cells[target.index] = sizeForCell(item, cell);
          })
        : entry,
    );
    if (occupant) {
      // The cell's component takes the moved component's place on the canvas.
      next[from.index] = sizeForCanvas(occupant);
    } else {
      next.splice(from.index, 1);
    }
    return { status: "moved", items: next, location: to };
  }

  // The cell the component leaves gets the target's component, or empties.
  const fill = occupant ? sizeForCell(occupant, item) : emptyCellFor(item);
  const next = items.map((entry) => {
    if (
      !isReportContainer(entry) ||
      (entry.id !== from.containerId && entry.id !== container.id)
    ) {
      return entry;
    }
    return withCells(entry, (cells) => {
      if (entry.id === from.containerId) cells[from.index] = fill;
      if (entry.id === container.id) {
        cells[target.index] = sizeForCell(item, cell);
      }
    });
  });
  return { status: "moved", items: next, location: to };
};

/**
 * The layer name the builder shows for a component, e.g. "Chart2" or
 * "Kpi Box1". The layers list title-cases it the same way with CSS.
 */
export const getReportItemLabel = (
  siblings: RBReportItem[],
  item: RBReportItem,
): string => {
  if (item.name) return item.name;
  const typeIndex = siblings
    .filter((sibling) => sibling?.type === item.type)
    .findIndex((sibling) => sibling.id === item.id);
  return `${item.type.replace("_", " ")}${typeIndex + 1}`.replace(
    /\b\w/g,
    (letter) => letter.toUpperCase(),
  );
};

/** The row and column of a cell, both counted from 1. */
export const getCellPosition = (
  container: ReportContainer,
  index: number,
): { row: number; column: number } => {
  const columns = Math.max(1, container.data.columns || 1);
  return {
    row: Math.floor(index / columns) + 1,
    column: (index % columns) + 1,
  };
};

export type ReportMoveOption =
  | {
      kind: "canvas";
      direction: "up" | "down";
      target: ReportMoveTarget;
    }
  | {
      kind: "out";
      position: "before" | "after";
      containerLabel: string;
      target: ReportMoveTarget;
    }
  | {
      kind: "cell";
      containerLabel: string;
      containerType: ReportContainerType;
      row: number;
      column: number;
      occupantLabel: string | null;
      target: ReportMoveTarget;
    };

/**
 * Every place a component can move to in one step, for the keyboard move menu:
 * up or down the canvas, out of its container, or into another cell.
 */
export const listReportItemMoveOptions = (
  items: RBReportItem[],
  itemId: string,
): ReportMoveOption[] => {
  const found = findReportItem(items, itemId);
  if (!found || found.item.type === "unknown") return [];
  const { item, location } = found;
  const options: ReportMoveOption[] = [];

  if (location.kind === "canvas") {
    if (location.index > 0) {
      options.push({
        kind: "canvas",
        direction: "up",
        target: { kind: "canvas", index: location.index - 1 },
      });
    }
    if (location.index < items.length - 1) {
      options.push({
        kind: "canvas",
        direction: "down",
        target: { kind: "canvas", index: location.index + 2 },
      });
    }
  } else {
    const containerIndex = items.findIndex(
      (entry) => entry.id === location.containerId,
    );
    const containerLabel = getReportItemLabel(items, items[containerIndex]);
    options.push(
      {
        kind: "out",
        position: "before",
        containerLabel,
        target: { kind: "canvas", index: containerIndex },
      },
      {
        kind: "out",
        position: "after",
        containerLabel,
        target: { kind: "canvas", index: containerIndex + 1 },
      },
    );
  }

  if (!canPlaceInCell(item.type)) return options;

  for (const container of items) {
    if (!isReportContainer(container)) continue;
    const containerLabel = getReportItemLabel(items, container);
    container.data.items.forEach((cell, index) => {
      if (!cell || cell.id === item.id) return;
      options.push({
        kind: "cell",
        containerLabel,
        containerType: container.type,
        ...getCellPosition(container, index),
        occupantLabel:
          cell.type === "unknown"
            ? null
            : getReportItemLabel(container.data.items, cell),
        target: { kind: "cell", containerId: container.id, index },
      });
    });
  }

  return options;
};
