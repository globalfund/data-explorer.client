import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AllAssetsView } from "./index";

jest.mock("app/hooks/useCMSData", () => ({ useCMSData: () => ({}) }));
jest.mock("app/components/table", () => ({ Table: () => null }));
jest.mock("app/hooks/queries/report-builder", () => ({
  usePatchAsset2: () => ({ mutate: mockRenameAsset }),
  usePatchFolder2: () => ({ mutate: jest.fn() }),
  useDuplicateAsset: () => ({ mutate: jest.fn() }),
  useDuplicateFolder: () => ({ mutate: jest.fn() }),
}));
const mockRenameAsset = jest.fn();

const asset = {
  id: "asset-1",
  name: "Old name",
  description: "",
  type: "text" as const,
  createdDate: "2026-12-01T00:00:00.000Z",
  updatedDate: "2026-12-01T00:00:00.000Z",
};
const refetch = jest.fn();
const renderAssets = () =>
  render(
    <MemoryRouter>
      <AllAssetsView
        selectedView="cards"
        assets={{ isLoading: false, data: [asset] }}
        refetch={refetch}
        checkedItems={[]}
        setCheckedItems={jest.fn()}
        detailsSidePanelOpen={false}
        handleFolderOpen={jest.fn()}
        onDeleteAsset={jest.fn()}
        onDeleteFolder={jest.fn()}
        handleUseAsset={jest.fn()}
        onMoveItemToFolder={jest.fn()}
        onDetailsClick={jest.fn()}
      />
    </MemoryRouter>,
  );
const renameTo = (name: string) => {
  fireEvent.click(document.getElementById(asset.id)!);
  fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
  const field = screen.getByRole("textbox");
  fireEvent.change(field, { target: { value: name } });
  fireEvent.keyDown(field, { key: "Enter" });
};

test("a saved asset rename closes the field and refreshes the list", () => {
  mockRenameAsset.mockImplementation((_data, options) => options.onSuccess());
  renderAssets();
  renameTo("New name");
  expect(mockRenameAsset).toHaveBeenCalledWith(
    { id: "asset-1", name: "New name" },
    expect.anything(),
  );
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(refetch).toHaveBeenCalled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("a failed asset rename says so and keeps the previous name", () => {
  mockRenameAsset.mockImplementation((_data, options) => options.onError());
  renderAssets();
  renameTo("New name");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByText("Old name")).toBeInTheDocument();
  expect(screen.queryByText("New name")).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent(
    `Couldn't rename "Old name". Please try again.`,
  );
  expect(refetch).not.toHaveBeenCalled();
});
