import { createStore } from "easy-peasy";
import {
  RBReportItem,
  RBReportItemsState,
  ReportItemOf,
} from "app/state/api/action-reducers/report-builder/sync";
import { createReportItem } from "./model";
import {
  canPlaceInCell,
  findReportItem,
  getCellPosition,
  getReportItemLabel,
  listReportItemMoveOptions,
  resolveReportItemMove,
  ReportMoveTarget,
} from "./move";

type Container = ReportItemOf<"grid" | "column">;

const chart = (id: string, options: Record<string, any> = {}) =>
  createReportItem("chart", {
    id,
    initialized: true,
    options: { backgroundColor: "#eeeeee", ...options },
  });

/** A chart as it is when added to a cell: the cell's size, grid styling. */
const cellChart = (id: string, width = "50%", height = "50%") => {
  const item = createReportItem("chart", {
    id,
    context: "grid",
    initialized: true,
    options: { width, height, backgroundColor: "#eeeeee" },
  });
  item.data = {
    dataset: "dataset-1",
    chartType: "bar",
    mapping: { x: { value: ["country"], mappedType: ["string"] } },
    appliedFilters: { region: ["Africa"] },
  };
  return item;
};

const grid = (id: string, cells: (RBReportItem | null)[]) => {
  const container = createReportItem("grid", { id, rows: 2, columns: 2 });
  container.data.items = container.data.items.map(
    (empty, index) => cells[index] ?? empty,
  );
  return container;
};

const column = (id: string, cells: (RBReportItem | null)[]) => {
  const container = createReportItem("column", { id, columns: 2 });
  container.data.items = container.data.items.map(
    (empty, index) => cells[index] ?? empty,
  );
  return container;
};

const cellsOf = (items: RBReportItem[], id: string) =>
  (items.find((item) => item.id === id) as Container).data.items;

const moved = (
  items: RBReportItem[],
  itemId: string,
  target: ReportMoveTarget,
) => {
  const result = resolveReportItemMove(items, itemId, target);
  if (result.status !== "moved") {
    throw new Error(`Expected a move, got "${result.status}"`);
  }
  return result;
};

const report = () => [
  createReportItem("text", { id: "title" }),
  grid("grid-1", [cellChart("chart-a"), null, cellChart("chart-b")]),
  chart("chart-c"),
  createReportItem("section_divider", { id: "divider" }),
];

describe("findReportItem", () => {
  test("finds canvas items and cell items with their container", () => {
    const items = report();
    expect(findReportItem(items, "chart-c")?.location).toEqual({
      kind: "canvas",
      index: 2,
    });
    expect(findReportItem(items, "chart-b")?.location).toEqual({
      kind: "cell",
      containerId: "grid-1",
      containerType: "grid",
      index: 2,
    });
    expect(findReportItem(items, "missing")).toBeNull();
  });
});

describe("resolveReportItemMove on the canvas", () => {
  test("reorders top-level items up and down", () => {
    const down = moved(report(), "title", { kind: "canvas", index: 3 });
    expect(down.items.map((item) => item.id)).toEqual([
      "grid-1",
      "chart-c",
      "title",
      "divider",
    ]);
    expect(down.location).toEqual({ kind: "canvas", index: 2 });

    const up = moved(report(), "divider", { kind: "canvas", index: 0 });
    expect(up.items.map((item) => item.id)).toEqual([
      "divider",
      "title",
      "grid-1",
      "chart-c",
    ]);
    expect(up.location).toEqual({ kind: "canvas", index: 0 });

    const last = moved(report(), "title", { kind: "canvas", index: 4 });
    expect(last.items.map((item) => item.id).at(-1)).toBe("title");
  });

  test("dropping a component next to itself changes nothing", () => {
    const items = report();
    for (const index of [2, 3]) {
      expect(
        resolveReportItemMove(items, "chart-c", { kind: "canvas", index }),
      ).toEqual({
        status: "unchanged",
        location: { kind: "canvas", index: 2 },
      });
    }
  });

  test("rejects unknown items and out-of-range positions", () => {
    const items = report();
    for (const index of [-1, 5, 1.5]) {
      expect(
        resolveReportItemMove(items, "chart-c", { kind: "canvas", index }),
      ).toEqual({ status: "invalid" });
    }
    expect(
      resolveReportItemMove(items, "missing", { kind: "canvas", index: 0 }),
    ).toEqual({ status: "invalid" });
    const emptyCell = cellsOf(items, "grid-1")[1];
    expect(
      resolveReportItemMove(items, emptyCell.id, { kind: "canvas", index: 0 }),
    ).toEqual({ status: "invalid" });
  });
});

describe("resolveReportItemMove out of a cell", () => {
  test("puts the component on the canvas and leaves an empty cell", () => {
    const items = report();
    const original = cellsOf(items, "grid-1")[0];
    const result = moved(items, "chart-a", { kind: "canvas", index: 3 });

    expect(result.items.map((item) => item.id)).toEqual([
      "title",
      "grid-1",
      "chart-c",
      "chart-a",
      "divider",
    ]);
    expect(result.location).toEqual({ kind: "canvas", index: 3 });

    const out = result.items[3];
    expect(out.data).toEqual(original.data);
    expect(out.options).toEqual({
      ...original.options,
      width: "100%",
      height: "500px",
    });

    const left = cellsOf(result.items, "grid-1")[0];
    expect(left).toMatchObject({
      type: "unknown",
      options: { width: "50%", height: "50%" },
    });
    expect(left.id).not.toBe("chart-a");
    // The original report is untouched.
    expect(cellsOf(items, "grid-1")[0]).toBe(original);
  });

  test("gives an image back its canvas height", () => {
    const image = createReportItem("image", {
      id: "image-1",
      context: "grid",
      options: { width: "50%", height: "50%", imgNormHeight: "320px" },
    });
    const result = moved([grid("grid-1", [image])], "image-1", {
      kind: "canvas",
      index: 0,
    });
    expect(result.items[0].options).toMatchObject({
      width: "100%",
      height: "320px",
      imgNormHeight: "320px",
    });

    const fresh = createReportItem("image", {
      id: "image-2",
      context: "grid",
    });
    const freshResult = moved([grid("grid-1", [fresh])], "image-2", {
      kind: "canvas",
      index: 1,
    });
    expect(freshResult.items[1].options).toMatchObject({
      height: "400px",
      imgNormHeight: "400px",
    });
  });
});

describe("resolveReportItemMove into a cell", () => {
  test("moves a canvas component into an empty cell", () => {
    const items = report();
    const result = moved(items, "chart-c", {
      kind: "cell",
      containerId: "grid-1",
      index: 1,
    });
    expect(result.items.map((item) => item.id)).toEqual([
      "title",
      "grid-1",
      "divider",
    ]);
    expect(result.location).toEqual({
      kind: "cell",
      containerId: "grid-1",
      containerType: "grid",
      index: 1,
    });
    const placed = cellsOf(result.items, "grid-1")[1];
    expect(placed.id).toBe("chart-c");
    expect(placed.options).toMatchObject({
      backgroundColor: "#eeeeee",
      width: "50%",
      height: "50%",
    });
  });

  test("swaps a canvas component with the component in a filled cell", () => {
    const result = moved(report(), "chart-c", {
      kind: "cell",
      containerId: "grid-1",
      index: 2,
    });
    expect(result.items.map((item) => item.id)).toEqual([
      "title",
      "grid-1",
      "chart-b",
      "divider",
    ]);
    expect(result.items[2].options).toMatchObject({
      width: "100%",
      height: "500px",
    });
    expect(result.items[2].data).toMatchObject({ dataset: "dataset-1" });
    expect(cellsOf(result.items, "grid-1")[2]).toMatchObject({
      id: "chart-c",
      options: { width: "50%", height: "50%" },
    });
  });

  test("moves between cells of the same grid", () => {
    const items = [grid("grid-1", [cellChart("chart-a", "30%", "40%")])];
    const result = moved(items, "chart-a", {
      kind: "cell",
      containerId: "grid-1",
      index: 3,
    });
    const cells = cellsOf(result.items, "grid-1");
    expect(cells[0]).toMatchObject({
      type: "unknown",
      options: { width: "30%", height: "40%" },
    });
    expect(cells[3]).toMatchObject({
      id: "chart-a",
      options: { width: "50%", height: "50%" },
    });
  });

  test("swaps components across a grid and a column, each fitting its cell", () => {
    const text = createReportItem("text", {
      id: "text-1",
      options: { width: "70%", height: "100%", color: "red" },
    });
    const items = [
      grid("grid-1", [cellChart("chart-a", "50%", "50%")]),
      column("column-1", [null, text]),
    ];
    const result = moved(items, "chart-a", {
      kind: "cell",
      containerId: "column-1",
      index: 1,
    });
    expect(cellsOf(result.items, "grid-1")[0]).toMatchObject({
      id: "text-1",
      options: { width: "50%", height: "50%", color: "red" },
    });
    expect(cellsOf(result.items, "column-1")[1]).toMatchObject({
      id: "chart-a",
      options: { width: "70%", height: "100%" },
    });
    expect(result.location).toMatchObject({
      containerId: "column-1",
      containerType: "column",
    });
  });

  test("dropping a component on its own cell changes nothing", () => {
    expect(
      resolveReportItemMove(report(), "chart-a", {
        kind: "cell",
        containerId: "grid-1",
        index: 0,
      }),
    ).toMatchObject({ status: "unchanged", location: { index: 0 } });
  });

  test("rejects containers, dividers and cells that don't exist", () => {
    const items = [...report(), grid("grid-2", [])];
    const invalid = { status: "invalid" };
    expect(
      resolveReportItemMove(items, "grid-2", {
        kind: "cell",
        containerId: "grid-1",
        index: 1,
      }),
    ).toEqual(invalid);
    expect(
      resolveReportItemMove(items, "divider", {
        kind: "cell",
        containerId: "grid-1",
        index: 1,
      }),
    ).toEqual(invalid);
    expect(
      resolveReportItemMove(items, "chart-c", {
        kind: "cell",
        containerId: "chart-a",
        index: 0,
      }),
    ).toEqual(invalid);
    for (const index of [-1, 4, 0.5]) {
      expect(
        resolveReportItemMove(items, "chart-c", {
          kind: "cell",
          containerId: "grid-1",
          index,
        }),
      ).toEqual(invalid);
    }
  });
});

describe("labels and positions", () => {
  test("names components as the layers list does", () => {
    const items = report();
    expect(getReportItemLabel(items, items[2])).toBe("Chart1");
    expect(getReportItemLabel(items, items[3])).toBe("Section Divider1");
    const cells = cellsOf(items, "grid-1");
    expect(getReportItemLabel(cells, cells[2])).toBe("Chart2");
    expect(getReportItemLabel(items, { ...items[0], name: "Intro" })).toBe(
      "Intro",
    );
  });

  test("counts cell rows and columns from 1", () => {
    const container = grid("grid-1", []);
    expect(getCellPosition(container, 0)).toEqual({ row: 1, column: 1 });
    expect(getCellPosition(container, 3)).toEqual({ row: 2, column: 2 });
    expect(
      getCellPosition(
        { ...container, data: { ...container.data, columns: 0 } },
        2,
      ),
    ).toEqual({ row: 3, column: 1 });
  });

  test("only leaf components fit in cells", () => {
    expect(canPlaceInCell("chart")).toBe(true);
    expect(canPlaceInCell("grid")).toBe(false);
    expect(canPlaceInCell("section_divider")).toBe(false);
  });
});

describe("listReportItemMoveOptions", () => {
  test("offers up, down and every other cell to a canvas component", () => {
    const options = listReportItemMoveOptions(report(), "chart-c");
    expect(options.slice(0, 2)).toEqual([
      { kind: "canvas", direction: "up", target: { kind: "canvas", index: 1 } },
      {
        kind: "canvas",
        direction: "down",
        target: { kind: "canvas", index: 4 },
      },
    ]);
    const cells = options.filter((option) => option.kind === "cell");
    expect(cells).toHaveLength(4);
    expect(cells[1]).toMatchObject({
      containerLabel: "Grid1",
      row: 1,
      column: 2,
      occupantLabel: null,
      target: { kind: "cell", containerId: "grid-1", index: 1 },
    });
    expect(cells[2]).toMatchObject({ occupantLabel: "Chart2" });
  });

  test("offers moving out of the container to a cell component", () => {
    const options = listReportItemMoveOptions(report(), "chart-a");
    expect(options.slice(0, 2)).toEqual([
      {
        kind: "out",
        position: "before",
        containerLabel: "Grid1",
        target: { kind: "canvas", index: 1 },
      },
      {
        kind: "out",
        position: "after",
        containerLabel: "Grid1",
        target: { kind: "canvas", index: 2 },
      },
    ]);
    // Its own cell is not offered.
    expect(
      options.filter((option) => option.kind === "cell").map((o) => o.target),
    ).not.toContainEqual({ kind: "cell", containerId: "grid-1", index: 0 });
  });

  test("keeps containers and dividers on the canvas", () => {
    const items = report();
    expect(listReportItemMoveOptions(items, "title")).toHaveLength(5);
    expect(listReportItemMoveOptions(items, "grid-1")).toEqual([
      { kind: "canvas", direction: "up", target: { kind: "canvas", index: 0 } },
      {
        kind: "canvas",
        direction: "down",
        target: { kind: "canvas", index: 3 },
      },
    ]);
    expect(listReportItemMoveOptions(items, "divider")).toEqual([
      { kind: "canvas", direction: "up", target: { kind: "canvas", index: 2 } },
    ]);
    expect(listReportItemMoveOptions(items, "missing")).toEqual([]);
  });
});

describe("the moveItem store action", () => {
  const makeStore = () => createStore({ report: RBReportItemsState });

  test("moves the component and marks the report dirty", () => {
    const store = makeStore();
    const actions = store.getActions().report;
    actions.hydrateReport({
      id: "report-1",
      name: "Report",
      description: "",
      settings: store.getState().report.settings,
      items: report(),
    });

    actions.moveItem({
      itemId: "chart-b",
      target: { kind: "canvas", index: 0 },
    });
    const state = store.getState().report;
    expect(state.dirty).toBe(true);
    expect(state.items[0]).toMatchObject({
      id: "chart-b",
      data: { appliedFilters: { region: ["Africa"] } },
    });
    expect(cellsOf(state.items, "grid-1")[2].type).toBe("unknown");
  });

  test("leaves the report clean when nothing moves", () => {
    const store = makeStore();
    const actions = store.getActions().report;
    actions.hydrateReport({
      id: "report-1",
      name: "Report",
      description: "",
      settings: store.getState().report.settings,
      items: report(),
    });
    const before = store.getState().report.items;
    actions.moveItem({ itemId: "title", target: { kind: "canvas", index: 1 } });
    actions.moveItem({
      itemId: "grid-1",
      target: { kind: "cell", containerId: "grid-1", index: 1 },
    });
    expect(store.getState().report.dirty).toBe(false);
    expect(store.getState().report.items).toEqual(before);
  });
});
