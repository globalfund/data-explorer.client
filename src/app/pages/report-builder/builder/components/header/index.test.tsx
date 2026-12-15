import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { StoreProvider, createStore } from "easy-peasy";
import { MemoryRouter, useLocation } from "react-router-dom";
import {
  RBReportItem,
  RBReportItemsControllerState,
  RBReportItemsState,
} from "app/state/api/action-reducers/report-builder/sync";
import { createReportItem } from "../../../component-registry/model";
import { trackPendingChartEdits } from "../chart/pending-edits";
import { useGetAsset } from "app/hooks/queries/report-builder";
import { ReportBuilderAssetPageHeader, ReportBuilderPageHeader } from "./index";

// rb-core.charts can't load under jest; the titles of the bar charts below
// only need its bar chart dimensions.
jest.mock(
  "app/pages/report-builder/builder/components/panel/elements-controller/chart/utils",
  () => ({
    getDimensions: (chartType: string) =>
      chartType === "bar"
        ? [
            { id: "bars", required: true },
            { id: "size", required: true, aggregation: true },
            { id: "breakdown", required: false },
          ]
        : [],
  }),
);
jest.mock("app/utils/exportReport", () => ({
  exportReportFromServer: jest.fn(),
}));
jest.mock("app/hooks/useCMSData", () => ({ useCMSData: () => ({}) }));
jest.mock("app/hooks/queries/report-builder", () => ({
  // Records which report each save was sent to.
  usePatchReport: (reportId: string) => ({
    ...mockMutation,
    mutate: (...args: unknown[]) => {
      mockSavedReportIds.push(reportId);
      return mockMutation.mutate(...args);
    },
  }),
  useGetReport: () => mockReportQuery,
  useGetAsset: jest.fn(),
}));
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useParams: () => ({ id: mockParams.id }),
  useNavigate: () => mockNavigate,
}));
jest.mock("./add-component", () => ({ __esModule: true, default: () => null }));
jest.mock("../asset-library-modal", () => ({ AssetLibraryModal: () => null }));
jest.mock("app/pages/report-builder/main/components/use-asset-modal", () => ({
  ReportBuilderUseAssetModal: () => null,
}));
jest.mock("app/pages/report-builder/main/components/new-report-modal", () => ({
  ReportBuilderNewReportModal: () => null,
}));
jest.mock(
  "app/pages/report-builder/main/components/report-issue-modal",
  () => ({ ReportBuilderReportIssueModal: () => null }),
);
const mockParams = { id: "report-1" };
const mockNavigate = jest.fn();
const mockSavedReportIds: string[] = [];
const mockMutation = {
  mutate: jest.fn(),
  mutateAsync: jest.fn(),
  reset: jest.fn(),
  isPending: false,
  isSuccess: false,
  isError: false,
  isPaused: false,
  error: null,
};
const mockReportQuery = { isError: false };
// Where links in the header took the router.
const RouterPath = () => {
  const location = useLocation();
  return (
    <React.Fragment>
      <span data-testid="router-path">{location.pathname}</span>
      <span data-testid="router-url">
        {location.pathname + location.search}
      </span>
    </React.Fragment>
  );
};
const setup = (
  options: {
    dirty?: boolean;
    id?: string;
    preview?: boolean;
    items?: RBReportItem[];
  } = {},
) => {
  window.history.replaceState(
    {},
    "",
    options.preview
      ? "/report-builder/reports/report-1"
      : "/report-builder/reports/report-1/edit",
  );
  const store = createStore({
    RBReportItemsState,
    RBReportItemsControllerState,
  });
  store.getActions().RBReportItemsState.hydrateReport({
    id: options.id ?? "report-1",
    name: "Report",
    description: "Description",
    settings: RBReportItemsState.settings,
    items: options.items ?? [
      createReportItem("text", { id: "empty" }),
      createReportItem("section_divider", { id: "complete" }),
    ],
  });
  if (options.dirty) store.getActions().RBReportItemsState.setName("Draft");
  const tree = () => (
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <StoreProvider store={store}>
        <ReportBuilderPageHeader />
        <RouterPath />
      </StoreProvider>
    </MemoryRouter>
  );
  const view = render(tree());
  return { store, ...view, rerenderHeader: () => view.rerender(tree()) };
};
beforeEach(() => {
  jest.useFakeTimers();
  mockParams.id = "report-1";
  mockSavedReportIds.length = 0;
  mockReportQuery.isError = false;
  Object.assign(mockMutation, {
    isPending: false,
    isSuccess: false,
    isError: false,
    isPaused: false,
    error: null,
  });
});
const untrackZooms: (() => void)[] = [];
afterEach(() => {
  jest.useRealTimers();
  untrackZooms.splice(0).forEach((untrack) => untrack());
});
// A chart zoom still waiting in its debounce: it reaches the store on flush.
const trackPendingZoom = (store: ReturnType<typeof setup>["store"]) =>
  untrackZooms.push(
    trackPendingChartEdits({
      flush: () => store.getActions().RBReportItemsState.setName("Zoomed"),
    }),
  );
const advance = (ms = 2000) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });
test("clean reports never autosave", () => {
  setup();
  advance();
  expect(mockMutation.mutate).not.toHaveBeenCalled();
});
test("dirty report saves after two seconds, including incomplete items", () => {
  const { store } = setup({ dirty: true });
  advance(1999);
  expect(mockMutation.mutate).not.toHaveBeenCalled();
  advance(1);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate).toHaveBeenCalledWith(
    {
      name: "Draft",
      description: "Description",
      settings: RBReportItemsState.settings,
      items: store.getState().RBReportItemsState.items,
    },
    expect.any(Object),
  );
  const [, callbacks] = mockMutation.mutate.mock.calls[0];
  act(() => callbacks.onSuccess());
  expect(store.getState().RBReportItemsState.dirty).toBe(false);
});
test("rapid edits restart the debounce and save only the latest content", () => {
  const { store } = setup({ dirty: true });
  advance(1500);
  act(() => store.getActions().RBReportItemsState.setName("Latest"));
  advance(1500);
  expect(mockMutation.mutate).not.toHaveBeenCalled();
  advance(500);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Latest");
});
test("an old save response cannot clear newer unsaved edits", () => {
  const { store } = setup({ dirty: true });
  advance();
  const [, callbacks] = mockMutation.mutate.mock.calls[0];
  act(() => store.getActions().RBReportItemsState.setName("Newer draft"));
  act(() => callbacks.onSuccess());
  expect(store.getState().RBReportItemsState.dirty).toBe(true);
  advance();
  expect(mockMutation.mutate.mock.calls[1][0].name).toBe("Newer draft");
});
test.each([{ preview: true }, { id: "different-report" }])(
  "autosave is blocked for %p",
  (options) => {
    setup({ ...options, dirty: true });
    advance();
    expect(mockMutation.mutate).not.toHaveBeenCalled();
  },
);
test("pending saves block overlapping requests", () => {
  mockMutation.isPending = true;
  setup({ dirty: true });
  advance();
  expect(mockMutation.mutate).not.toHaveBeenCalled();
  expect(screen.getByText("Saving...")).toBeInTheDocument();
});
test("failed saves retain the dirty draft and show an error", () => {
  mockMutation.isError = true;
  const { store } = setup({ dirty: true });
  expect(screen.getByText(/Couldn't save changes/)).toBeInTheDocument();
  expect(store.getState().RBReportItemsState.dirty).toBe(true);
});
test.each([403, 404])(
  "a %i save error stops autosave from retrying",
  (status) => {
    Object.assign(mockMutation, {
      isError: true,
      error: { isAxiosError: true, response: { status } },
    });
    const { store } = setup({ dirty: true });
    advance();
    expect(mockMutation.mutate).not.toHaveBeenCalled();
    expect(store.getState().RBReportItemsState.dirty).toBe(true);
  },
);
test("a server error still retries the save", () => {
  Object.assign(mockMutation, {
    isError: true,
    error: { isAxiosError: true, response: { status: 500 } },
  });
  setup({ dirty: true });
  advance();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
});
test("offline saves show a connection warning", () => {
  mockMutation.isPaused = true;
  setup();
  expect(
    screen.getByText(/changes will sync when connection is restored/),
  ).toBeInTheDocument();
});
test("renaming through the input updates the draft and schedules a save", () => {
  const { store } = setup();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Renamed" },
  });
  expect(store.getState().RBReportItemsState.name).toBe("Renamed");
  advance();
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Renamed");
});
test("preview disables renaming and unmount cancels scheduled saves", () => {
  const { unmount } = setup({ dirty: true, preview: true });
  expect(screen.getByRole("textbox")).toBeDisabled();
  unmount();
  advance();
  expect(mockMutation.mutate).not.toHaveBeenCalled();
});
test("saved status resets after five seconds", () => {
  mockMutation.isSuccess = true;
  setup();
  expect(screen.getByText("Saved")).toBeInTheDocument();
  advance(4999);
  expect(mockMutation.reset).not.toHaveBeenCalled();
  advance(1);
  expect(mockMutation.reset).toHaveBeenCalledTimes(1);
});
test("failed saves back off before retrying", () => {
  setup({ dirty: true });
  advance();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  act(() => mockMutation.mutate.mock.calls[0][1].onError());
  advance(3999);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  advance(1);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(2);
  act(() => mockMutation.mutate.mock.calls[1][1].onError());
  advance(7999);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(2);
  advance(1);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(3);
});
test("switching to preview saves pending edits straight away", () => {
  const { rerenderHeader } = setup({ dirty: true });
  advance(500);
  window.history.replaceState({}, "", "/report-builder/reports/report-1");
  rerenderHeader();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Draft");
  advance(5000);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
});
test("Preview saves unsaved edits first and opens once they're saved", async () => {
  mockMutation.mutateAsync.mockResolvedValue({});
  const { store } = setup({ dirty: true });
  fireEvent.click(screen.getByText("Preview"));
  expect(mockMutation.mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Draft" }),
  );
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(screen.getByTestId("router-path")).toHaveTextContent(/^\/$/);
  await act(async () => {});
  expect(mockNavigate).toHaveBeenCalledWith("/report-builder/reports/report-1");
  expect(store.getState().RBReportItemsState.dirty).toBe(false);
});
test("a failed save keeps the editor open with the edits", async () => {
  mockMutation.mutateAsync.mockRejectedValue(new Error("offline"));
  const { store } = setup({ dirty: true });
  fireEvent.click(screen.getByText("Preview"));
  await act(async () => {});
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(screen.getByTestId("router-path")).toHaveTextContent(/^\/$/);
  expect(store.getState().RBReportItemsState.dirty).toBe(true);
});
test("Preview of a saved report doesn't save again", () => {
  setup();
  fireEvent.click(screen.getByText("Preview"));
  expect(mockMutation.mutateAsync).not.toHaveBeenCalled();
  expect(screen.getByTestId("router-path")).toHaveTextContent(
    "/report-builder/reports/report-1",
  );
});
test("switching reports saves the previous report's edits to that report", () => {
  const { rerenderHeader } = setup({ dirty: true });
  advance(500);
  mockParams.id = "report-2";
  rerenderHeader();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Draft");
  expect(mockSavedReportIds).toEqual(["report-1"]);
  advance(5000);
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
});
test("an earlier save's status reset doesn't clear a later save's error", () => {
  mockMutation.isSuccess = true;
  const { rerenderHeader } = setup();
  advance(3000);
  Object.assign(mockMutation, {
    isSuccess: false,
    isError: true,
    error: { isAxiosError: true, response: { status: 403 } },
  });
  rerenderHeader();
  advance(5000);
  expect(mockMutation.reset).not.toHaveBeenCalled();
});
test("Preview includes a chart zoom that hasn't reached the report yet", async () => {
  mockMutation.mutateAsync.mockResolvedValue({});
  const { store } = setup();
  trackPendingZoom(store);
  fireEvent.click(screen.getByText("Preview"));
  expect(mockMutation.mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Zoomed" }),
  );
  await act(async () => {});
  expect(mockNavigate).toHaveBeenCalledWith("/report-builder/reports/report-1");
});
test("leaving the editor includes a chart zoom that hasn't reached the report yet", () => {
  const { store, unmount } = setup();
  trackPendingZoom(store);
  unmount();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Zoomed");
});
test("switching to preview saves the report as it is by then", () => {
  const { store } = setup({ dirty: true });
  window.history.replaceState({}, "", "/report-builder/reports/report-1");
  // A chart's last zoom, written as the editor unmounted.
  act(() => store.getActions().RBReportItemsState.setName("Zoomed"));
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Zoomed");
});
test("a Preview save that finishes after leaving the report changes nothing", async () => {
  let finishSave = () => {};
  mockMutation.mutateAsync.mockImplementation(
    () =>
      new Promise((resolve) => {
        finishSave = () => resolve({});
      }),
  );
  const { store, rerenderHeader } = setup({ dirty: true });
  fireEvent.click(screen.getByText("Preview"));
  mockParams.id = "report-2";
  rerenderHeader();
  act(() => {
    const actions = store.getActions().RBReportItemsState;
    actions.hydrateReport({
      id: "report-2",
      name: "Other",
      description: "",
      settings: RBReportItemsState.settings,
      items: [],
    });
    actions.setName("Other, edited");
  });
  await act(async () => finishSave());
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(store.getState().RBReportItemsState).toMatchObject({
    id: "report-2",
    dirty: true,
  });
});
test.each([
  { saveFailed: true, warns: true },
  { saveFailed: false, warns: false },
])(
  "closing the tab in preview with a draft warns only if its save failed (%p)",
  ({ saveFailed, warns }) => {
    mockMutation.isError = saveFailed;
    setup({ dirty: true, preview: true });
    const close = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(close);
    expect(close.defaultPrevented).toBe(warns);
  },
);
test("leaving the editor saves pending edits", () => {
  const { unmount } = setup({ dirty: true });
  advance(500);
  unmount();
  expect(mockMutation.mutate).toHaveBeenCalledTimes(1);
  expect(mockMutation.mutate.mock.calls[0][0].name).toBe("Draft");
});
test("leaving a clean editor saves nothing", () => {
  const { unmount } = setup();
  unmount();
  expect(mockMutation.mutate).not.toHaveBeenCalled();
});
test("closing the tab with unsaved edits asks for confirmation", () => {
  const { store } = setup({ dirty: true });
  const dirtyClose = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(dirtyClose);
  expect(dirtyClose.defaultPrevented).toBe(true);
  act(() => store.getActions().RBReportItemsState.markClean());
  const cleanClose = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(cleanClose);
  expect(cleanClose.defaultPrevented).toBe(false);
});
test.each([false, true])(
  "a report that can't be loaded shows no name or actions (preview: %s)",
  (preview) => {
    mockReportQuery.isError = true;
    setup({ preview, dirty: true });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Preview")).not.toBeInTheDocument();
    expect(screen.queryByText("Back to Edit")).not.toBeInTheDocument();
    expect(screen.queryByText("Share")).not.toBeInTheDocument();
    expect(screen.getByText("My Reports")).toBeInTheDocument();
  },
);
test("a report preview's breadcrumb goes back to the reports", () => {
  setup({ preview: true });
  fireEvent.click(screen.getByRole("link", { name: "My Reports" }));
  expect(screen.getByTestId("router-url")).toHaveTextContent(
    /^\/report-builder$/,
  );
});

const setupAssetPreview = (query: Record<string, unknown>) => {
  mockParams.id = "asset-1";
  jest.mocked(useGetAsset).mockReturnValue(query as any);
  const store = createStore({
    RBReportItemsState,
    RBReportItemsControllerState,
  });
  return render(
    <MemoryRouter initialEntries={["/report-builder/assets/asset-1"]}>
      <StoreProvider store={store}>
        <ReportBuilderAssetPageHeader />
        <RouterPath />
      </StoreProvider>
    </MemoryRouter>,
  );
};
test("an asset preview's breadcrumb and Back to Assets both go to the assets list", () => {
  setupAssetPreview({
    isError: false,
    data: { data: { id: "asset-1", name: "Renamed asset" } },
  });
  expect(screen.queryByText("My Reports")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox")).toHaveValue("Renamed asset");

  fireEvent.click(screen.getByText("Back to Assets"));
  expect(mockNavigate).toHaveBeenCalledWith(
    "/report-builder?section=allAssets",
  );
  fireEvent.click(screen.getByRole("link", { name: "My Assets" }));
  expect(screen.getByTestId("router-url")).toHaveTextContent(
    "/report-builder?section=allAssets",
  );
});
test("an asset that can't be loaded still links back to the assets list", () => {
  setupAssetPreview({ isError: true, data: undefined });
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByText("Back to Assets")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "My Assets" })).toHaveAttribute(
    "href",
    "/report-builder?section=allAssets",
  );
});

// A bar chart of allocations that has rendered, so the report shows it.
const renderedBarChart = (id: string, options: Record<string, any> = {}) => {
  const chart = createReportItem("chart", {
    id,
    initialized: true,
    options: { showChartName: true, ...options },
  });
  return {
    ...chart,
    data: {
      dataset: "gf_allocations",
      chartType: "bar",
      mapping: {
        bars: { value: ["Continent1"], mappedType: ["string"] },
        size: {
          value: ["AllocationAmountReferenceRate"],
          mappedType: ["number"],
          config: { aggregation: ["sum"] },
        },
      },
      renderedChartData: { renderedContent: "" },
    },
  } as RBReportItem;
};
test("sharing a report whose charts have titles opens the share options", () => {
  setup({
    preview: true,
    items: [
      renderedBarChart("data-title"),
      renderedBarChart("own-title", {
        chartTitle: "Allocations",
        chartTitleAuto: false,
      }),
    ],
  });
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(screen.getByRole("menu")).toHaveTextContent("Copy URL Link");
  expect(
    screen.queryByRole("dialog", { name: "Not ready to share" }),
  ).not.toBeInTheDocument();
});
test("sharing waits until every chart in the report has a title", () => {
  const untitledInGrid = renderedBarChart("untitled-in-grid", {
    chartTitle: "",
    chartTitleAuto: false,
  });
  const { store } = setup({
    preview: true,
    items: [
      renderedBarChart("titled"),
      // Hidden titles and unfinished charts don't reach readers.
      renderedBarChart("hidden-title", {
        chartTitle: "",
        chartTitleAuto: false,
        showChartName: false,
      }),
      createReportItem("chart", { id: "unfinished" }),
      {
        ...createReportItem("grid", { id: "grid", rows: 1, columns: 1 }),
        data: { rows: 1, columns: 1, items: [untitledInGrid] },
      } as RBReportItem,
    ],
  });
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
  const dialog = screen.getByRole("dialog", { name: "Not ready to share" });
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  const issues = screen.getAllByRole("button", { name: /needs a title/ });
  expect(issues).toHaveLength(1);
  expect(dialog).toHaveTextContent("Bar Chart of Allocations needs a titleFix");

  fireEvent.click(issues[0]);
  expect(mockNavigate).toHaveBeenCalledWith(
    "/report-builder/reports/report-1/edit",
  );
  expect(store.getState().RBReportItemsControllerState.item).toEqual({
    type: "chart",
    open: true,
    id: "untitled-in-grid",
    parent: { id: "grid", type: "grid", open: false },
  });
});
