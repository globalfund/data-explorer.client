import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axiosInstance from "app/utils/axiosInstance";
import {
  buildListFilter,
  useGetAsset,
  useGetReport,
  useGetReports,
  usePatchAsset2,
  usePatchReport,
  usePatchReport2,
  useCreateReport,
  useDeleteReport,
  useDuplicateReport,
  useFilteredDataset,
  useGFDatasetPage,
  useGetFolders,
  useDatasetFilterOptions,
  useMultiDeleteReportsFolders,
} from "./report-builder";
import { createReportItem } from "app/pages/report-builder/component-registry/model";
import { RBReportItemsState } from "app/state/api/action-reducers/report-builder/sync";

jest.mock("app/utils/axiosInstance", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));
const clients: QueryClient[] = [];
const setup = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
  clients.push(client);
  return {
    client,
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  };
};
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
});
beforeEach(() => {
  localStorage.setItem("accessToken", "test-token");
});
const auth = { headers: { Authorization: "Bearer test-token" } };

test("report fetch is disabled without an ID and fetches when an ID arrives", async () => {
  const { wrapper } = setup();
  jest
    .mocked(axiosInstance.get)
    .mockResolvedValue({ data: { id: "one", name: "Report" } });
  const { result, rerender } = renderHook(
    ({ id }: { id?: string }) => useGetReport(id),
    { wrapper, initialProps: { id: undefined as string | undefined } },
  );
  expect(axiosInstance.get).not.toHaveBeenCalled();
  rerender({ id: "one" });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(axiosInstance.get).toHaveBeenCalledWith("/report/one", auth);
  expect(result.current.data?.data.name).toBe("Report");
});
test("report fetch exposes server errors", async () => {
  const { wrapper } = setup();
  jest
    .mocked(axiosInstance.get)
    .mockRejectedValueOnce(new Error("Unavailable"));
  const { result } = renderHook(() => useGetReport("one"), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.error?.message).toBe("Unavailable");
});
test("filter options send applied filters under the key the server reads", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.post).mockResolvedValue({ data: [] });
  const { result } = renderHook(
    () => useDatasetFilterOptions("gf_allocations", { component: ["HIV"] }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(axiosInstance.post).toHaveBeenCalledWith(
    "/report/filter-options",
    { datasetId: "gf_allocations", filters: { component: ["HIV"] } },
    auth,
  );
});
test("report and asset folder lists are cached separately", async () => {
  const { client, wrapper } = setup();
  jest.mocked(axiosInstance.get).mockImplementation(async (_url, config) => ({
    data: [{ id: String(config?.params?.filter) }],
  }));
  const params = { sort: "createdDate DESC", search: "" };
  const reports = renderHook(
    () => useGetFolders({ ...params, type: "report" }),
    { wrapper },
  );
  const assets = renderHook(() => useGetFolders({ ...params, type: "asset" }), {
    wrapper,
  });
  await waitFor(() => expect(assets.result.current.isSuccess).toBe(true));
  await waitFor(() => expect(reports.result.current.isSuccess).toBe(true));
  expect(axiosInstance.get).toHaveBeenCalledTimes(2);
  expect(reports.result.current.data?.data[0].id).toContain('"type":"report"');
  expect(assets.result.current.data?.data[0].id).toContain('"type":"asset"');
  expect(client.getQueryCache().findAll().length).toBe(2);
});
test("report search sends report and folder filters with sorting", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.get).mockResolvedValue({ data: [] });
  const { result } = renderHook(
    () =>
      useGetReports({
        sort: "name ASC",
        search: "Health",
        onlyRootLevel: true,
        includeFolders: true,
      }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const [url, config] = jest.mocked(axiosInstance.get).mock.calls[0];
  expect(url).toBe("/reports");
  expect(JSON.parse(config!.params.filter)).toEqual({
    where: { name: { like: ".*Health.*", options: "i" } },
    order: ["name ASC"],
  });
  expect(JSON.parse(config!.params.folderFilter).where.type).toBe("report");
  expect(config).toMatchObject({
    ...auth,
    params: { onlyRootLevel: true, includeFolders: true },
  });
});
test("search text with quotes and regex characters is matched literally", () => {
  const filter = JSON.parse(
    buildListFilter("name ASC", 'Q1 "draft" [v2] (HIV)', { type: "chart" }),
  );
  expect(filter).toEqual({
    where: {
      name: { like: '.*Q1 "draft" \\[v2\\] \\(HIV\\).*', options: "i" },
      type: "chart",
    },
    order: ["name ASC"],
  });
  expect(new RegExp(filter.where.name.like).test('Q1 "draft" [v2] (HIV)')).toBe(
    true,
  );
  expect(JSON.parse(buildListFilter("createdDate DESC", ""))).toEqual({
    order: ["createdDate DESC"],
  });
});
test("patch sends persisted content and invalidates both list and detail caches", async () => {
  const { client, wrapper } = setup();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  jest.mocked(axiosInstance.patch).mockResolvedValue({ data: {} });
  const { result } = renderHook(() => usePatchReport("one"), { wrapper });
  const payload = { name: "Changed", items: [createReportItem("text")] };
  await act(async () => {
    await result.current.mutateAsync(payload);
  });
  expect(axiosInstance.patch).toHaveBeenCalledWith(
    "/report/one",
    payload,
    auth,
  );
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["ReportBuilderGetReports"],
  });
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["ReportBuilderGetReport", "one"],
  });
});
test("failed saves expose errors and do not invalidate saved report caches", async () => {
  const { client, wrapper } = setup();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  jest
    .mocked(axiosInstance.patch)
    .mockRejectedValueOnce(new Error("Save failed"));
  const { result } = renderHook(() => usePatchReport("one"), { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync({ name: "Draft" })).rejects.toThrow(
      "Save failed",
    );
  });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(invalidate).not.toHaveBeenCalled();
});
test("a dashboard rename waits for the report's pending editor save", async () => {
  const { wrapper } = setup();
  let finishEditorSave = () => {};
  jest
    .mocked(axiosInstance.patch)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishEditorSave = () => resolve({ data: {} });
        }),
    )
    .mockResolvedValue({ data: {} });
  const { result } = renderHook(
    () => ({ save: usePatchReport("one"), rename: usePatchReport2() }),
    { wrapper },
  );
  act(() => result.current.save.mutate({ name: "Old" }));
  await waitFor(() => expect(axiosInstance.patch).toHaveBeenCalledTimes(1));

  // Another report's rename goes ahead; this report's waits.
  await act(async () => {
    await result.current.rename.mutateAsync({ id: "two", name: "Other" });
  });
  act(() => result.current.rename.mutate({ id: "one", name: "New" }));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(axiosInstance.patch).toHaveBeenCalledTimes(2);

  await act(async () => finishEditorSave());
  await waitFor(() => expect(axiosInstance.patch).toHaveBeenCalledTimes(3));
  expect(axiosInstance.patch).toHaveBeenLastCalledWith(
    "/report/one",
    { id: "one", name: "New" },
    auth,
  );
});
test("a dashboard asset rename shows when its preview opens again", async () => {
  const { wrapper } = setup();
  jest
    .mocked(axiosInstance.get)
    .mockResolvedValueOnce({ data: { id: "a1", name: "Old" } });
  const firstVisit = renderHook(() => useGetAsset("a1"), { wrapper });
  await waitFor(() => expect(firstVisit.result.current.isSuccess).toBe(true));
  firstVisit.unmount();

  // The server answers 204 with no body.
  jest.mocked(axiosInstance.patch).mockResolvedValueOnce({ data: "" });
  jest
    .mocked(axiosInstance.get)
    .mockResolvedValueOnce({ data: { id: "a1", name: "New" } });
  const rename = renderHook(usePatchAsset2, { wrapper });
  await act(async () => {
    await rename.result.current.mutateAsync({ id: "a1", name: "New" });
  });
  expect(axiosInstance.patch).toHaveBeenCalledWith(
    "/asset/a1",
    { id: "a1", name: "New" },
    auth,
  );

  // The new name shows from the first render, then the asset is fetched again.
  const secondVisit = renderHook(() => useGetAsset("a1"), { wrapper });
  expect(secondVisit.result.current.data?.data.name).toBe("New");
  expect(secondVisit.result.current.isFetching).toBe(true);
  await waitFor(() =>
    expect(secondVisit.result.current.isFetching).toBe(false),
  );
  expect(axiosInstance.get).toHaveBeenCalledTimes(2);
  expect(secondVisit.result.current.data?.data.name).toBe("New");
});
test("a failed asset rename leaves the open preview's name as it was", async () => {
  const { client, wrapper } = setup();
  jest
    .mocked(axiosInstance.get)
    .mockResolvedValueOnce({ data: { id: "a1", name: "Old" } });
  const preview = renderHook(() => useGetAsset("a1"), { wrapper });
  await waitFor(() => expect(preview.result.current.isSuccess).toBe(true));
  const invalidate = jest.spyOn(client, "invalidateQueries");
  jest
    .mocked(axiosInstance.patch)
    .mockRejectedValueOnce(new Error("Rename failed"));
  const rename = renderHook(usePatchAsset2, { wrapper });
  await act(async () => {
    await expect(
      rename.result.current.mutateAsync({ id: "a1", name: "New" }),
    ).rejects.toThrow("Rename failed");
  });
  expect(preview.result.current.data?.data.name).toBe("Old");
  expect(invalidate).not.toHaveBeenCalled();
});
test("create sends report metadata, settings and items", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.post).mockResolvedValue({ data: {} });
  const { result } = renderHook(useCreateReport, { wrapper });
  const payload = {
    id: "one",
    name: "New",
    description: "Description",
    items: [],
    settings: RBReportItemsState.settings,
  };
  await act(async () => {
    await result.current.mutateAsync(payload);
  });
  expect(axiosInstance.post).toHaveBeenCalledWith("/report", payload, auth);
});
test("delete and duplicate use authenticated report endpoints", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.delete).mockResolvedValue({});
  jest.mocked(axiosInstance.get).mockResolvedValue({});
  const remove = renderHook(useDeleteReport, { wrapper });
  const duplicate = renderHook(useDuplicateReport, { wrapper });
  await act(async () => {
    await remove.result.current.mutateAsync("one");
    await duplicate.result.current.mutateAsync("one");
  });
  expect(axiosInstance.delete).toHaveBeenCalledWith("/report/one", auth);
  expect(axiosInstance.get).toHaveBeenCalledWith("/report/duplicate/one", auth);
});
test("bulk deletion dispatches each item type and reports partial failures", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.delete).mockResolvedValue({});
  const { result } = renderHook(useMultiDeleteReportsFolders, { wrapper });
  await act(async () => {
    await result.current.mutateAsync([
      { id: "r", type: "report" },
      { id: "f", type: "folder" },
      { id: "a", type: "asset" },
    ]);
  });
  for (const url of ["/report/r", "/folder/f", "/asset/a"])
    expect(axiosInstance.delete).toHaveBeenCalledWith(url, auth);
  jest
    .mocked(axiosInstance.delete)
    .mockRejectedValueOnce(new Error("Delete failed"));
  await act(async () => {
    await expect(
      result.current.mutateAsync([{ id: "r", type: "report" }]),
    ).rejects.toThrow("Delete failed");
  });
});
const datasetParams = {
  datasetId: "results",
  filters: { country: ["Kenya"] },
  sorting: [{ column: "amount", order: "desc" as const }],
  pageSize: 2,
  limitToTop: true,
  limitToTopValue: "10",
  groupRemainderAsOther: false,
};
test("filtered dataset paginates until total count and preserves filtering/sorting", async () => {
  const { wrapper } = setup();
  jest
    .mocked(axiosInstance.post)
    .mockResolvedValueOnce({
      data: { result: [{ id: 1 }, { id: 2 }], count: 3 },
    })
    .mockResolvedValueOnce({ data: { result: [{ id: 3 }], count: 3 } });
  const { result } = renderHook(() => useFilteredDataset(datasetParams), {
    wrapper,
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.hasNextPage).toBe(true);
  await act(async () => {
    await result.current.fetchNextPage();
  });
  await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  const { pageSize, ...payload } = datasetParams;
  expect(axiosInstance.post).toHaveBeenNthCalledWith(
    2,
    "/report/filter-dataset",
    payload,
    { ...auth, params: { page: 2, pageSize } },
  );
  expect(
    result.current.data?.pages.flatMap((page) => page.data.result),
  ).toHaveLength(3);
});
test("empty datasets stop pagination and missing dataset IDs disable requests", async () => {
  const { wrapper } = setup();
  jest
    .mocked(axiosInstance.post)
    .mockResolvedValue({ data: { result: [], count: 0 } });
  const { result, rerender } = renderHook(
    ({ datasetId }) => useFilteredDataset({ ...datasetParams, datasetId }),
    { wrapper, initialProps: { datasetId: "" } },
  );
  expect(axiosInstance.post).not.toHaveBeenCalled();
  rerender({ datasetId: "results" });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.hasNextPage).toBe(false);
});
test("dataset page changes request the correct page and page size", async () => {
  const { wrapper } = setup();
  jest.mocked(axiosInstance.get).mockResolvedValue({ data: {} });
  const { result, rerender } = renderHook(
    ({ page }) => useGFDatasetPage("results", page, 25),
    { wrapper, initialProps: { page: 1 } },
  );
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  rerender({ page: 2 });
  await waitFor(() =>
    expect(axiosInstance.get).toHaveBeenLastCalledWith(
      "/report-builder/gf-dataset/results",
      { ...auth, params: { page: 2, pageSize: 25 } },
    ),
  );
});
