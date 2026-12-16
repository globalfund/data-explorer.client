import React from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { StoreProvider, createStore } from "easy-peasy";
import {
  RBReportItemsControllerState,
  RBReportItemsState,
  ReportItemOf,
} from "app/state/api/action-reducers/report-builder/sync";
import { createReportItem } from "app/pages/report-builder/component-registry/model";
import { useReportEditorShortcuts } from "./useReportEditorShortcuts";

const Shortcuts: React.FC<{ enabled?: boolean }> = ({ enabled = true }) => {
  useReportEditorShortcuts(enabled);
  return (
    <React.Fragment>
      <input aria-label="Report name" />
      <textarea aria-label="Notes" />
      <div contentEditable suppressContentEditableWarning data-testid="rte">
        <p data-testid="rte-paragraph">Text</p>
      </div>
      <div
        role="combobox"
        aria-controls="options"
        aria-expanded={false}
        tabIndex={0}
        data-testid="combobox"
      />
      <button type="button">Assets</button>
    </React.Fragment>
  );
};

const setup = (enabled = true) => {
  const grid = createReportItem("grid", { id: "grid", columns: 2 });
  grid.data.items[0] = createReportItem("image", {
    id: grid.data.items[0].id,
    context: "grid",
  });
  const store = createStore({
    RBReportItemsState,
    RBReportItemsControllerState,
  });
  store.getActions().RBReportItemsState.hydrateReport({
    id: "report-1",
    name: "Report",
    description: "",
    settings: RBReportItemsState.settings,
    items: [
      createReportItem("text", { id: "text" }),
      createReportItem("image", { id: "image" }),
      grid,
    ],
  });
  const view = render(
    <StoreProvider store={store}>
      <Shortcuts enabled={enabled} />
    </StoreProvider>,
  );
  const ids = () => store.getState().RBReportItemsState.items.map((i) => i.id);
  const cells = () =>
    (
      store
        .getState()
        .RBReportItemsState.items.find(
          (i) => i.id === "grid",
        ) as ReportItemOf<"grid">
    ).data.items;
  const selected = () => store.getState().RBReportItemsControllerState.item;
  const select = (id: string, parent?: "grid") =>
    act(() =>
      store.getActions().RBReportItemsControllerState.setItem({
        id,
        type: id === "image" ? "image" : "text",
        open: true,
        ...(parent
          ? { parent: { id: parent, type: "grid", open: false } }
          : {}),
      }),
    );
  // fireEvent returns false once a handler prevents the key's default.
  const press = (
    init: KeyboardEventInit,
    target: Element | Window = document.body,
  ) => {
    let prevented = false;
    act(() => {
      prevented = !fireEvent.keyDown(target, init);
    });
    return prevented;
  };
  return { store, view, grid, ids, cells, selected, select, press };
};

test.each(["Delete", "Backspace"])(
  "%s deletes the selected component and Ctrl+Z puts it back, selected",
  (key) => {
    const { ids, selected, select, press } = setup();
    select("image");
    expect(press({ key })).toBe(true);
    expect(ids()).toEqual(["text", "grid"]);
    expect(selected()).toEqual({ id: "", type: null, open: false });

    expect(press({ key: "z", ctrlKey: true })).toBe(true);
    expect(ids()).toEqual(["text", "image", "grid"]);
    expect(selected()).toEqual({ id: "image", type: "image", open: true });
  },
);

test("⌘Z undoes too, and so does a capital Z with Caps Lock on", () => {
  const { ids, select, press } = setup();
  select("image");
  press({ key: "Delete" });
  select("text");
  press({ key: "Delete" });
  expect(press({ key: "z", metaKey: true })).toBe(true);
  expect(ids()).toEqual(["text", "grid"]);
  expect(press({ key: "Z", metaKey: true })).toBe(true);
  expect(ids()).toEqual(["text", "image", "grid"]);
});

test("deletes a component in a grid cell, leaving the cell empty, and undoes it", () => {
  const { grid, cells, selected, select, press } = setup();
  const cellId = grid.data.items[0].id;
  select(cellId, "grid");
  expect(press({ key: "Delete" })).toBe(true);
  expect(cells()[0]).toMatchObject({ id: cellId, type: "unknown" });

  expect(press({ key: "z", ctrlKey: true })).toBe(true);
  expect(cells()[0]).toEqual(grid.data.items[0]);
  expect(selected()).toEqual({
    id: cellId,
    type: "image",
    open: true,
    parent: { id: "grid", type: "grid", open: false },
  });
});

test("an empty cell, or nothing selected, leaves the keys alone", () => {
  const { store, grid, ids, select, press } = setup();
  expect(press({ key: "Delete" })).toBe(false);
  act(() =>
    store.getActions().RBReportItemsControllerState.setItem({
      id: grid.data.items[1].id,
      type: "unknown",
      open: true,
      parent: { id: "grid", type: "grid", open: true },
    }),
  );
  expect(press({ key: "Backspace" })).toBe(false);
  select("missing");
  expect(press({ key: "Delete" })).toBe(false);
  expect(ids()).toEqual(["text", "image", "grid"]);
  // Nothing to undo: the browser keeps the shortcut.
  expect(press({ key: "z", ctrlKey: true })).toBe(false);
});

test("typing in a field or a text component keeps its own Backspace and undo", () => {
  const { view, ids, select, press } = setup();
  select("image");
  press({ key: "Delete" });
  select("text");

  const fields = [
    view.getByLabelText("Report name"),
    view.getByLabelText("Notes"),
    view.getByTestId("rte"),
    view.getByTestId("rte-paragraph"),
    view.getByTestId("combobox"),
  ];
  for (const field of fields) {
    expect(press({ key: "Backspace" }, field)).toBe(false);
    expect(press({ key: "Delete" }, field)).toBe(false);
    expect(press({ key: "z", ctrlKey: true }, field)).toBe(false);
    expect(press({ key: "z", metaKey: true }, field)).toBe(false);
  }
  expect(ids()).toEqual(["text", "grid"]);

  // A focused button isn't typing.
  expect(press({ key: "z", ctrlKey: true }, view.getByText("Assets"))).toBe(
    true,
  );
  expect(ids()).toEqual(["text", "image", "grid"]);
});

test("keys pressed in a dialog or menu, or while one is open, are left to it", () => {
  const { ids, select, press } = setup();
  select("image");

  const menu = document.createElement("ul");
  menu.setAttribute("role", "menu");
  document.body.appendChild(menu);
  expect(press({ key: "Delete" }, menu)).toBe(false);
  menu.remove();

  // A closed modal kept in the page doesn't count.
  const modal = document.createElement("div");
  modal.className = "MuiModal-root MuiModal-hidden";
  document.body.appendChild(modal);
  expect(press({ key: "Delete" })).toBe(true);
  expect(ids()).toEqual(["text", "grid"]);

  modal.classList.remove("MuiModal-hidden");
  expect(press({ key: "z", ctrlKey: true })).toBe(false);
  expect(ids()).toEqual(["text", "grid"]);
  modal.remove();
});

test("other shortcuts, held keys and handled keys are ignored", () => {
  const { ids, select, press } = setup();
  select("image");
  expect(press({ key: "Backspace", metaKey: true })).toBe(false);
  expect(press({ key: "Delete", altKey: true })).toBe(false);
  expect(press({ key: "Delete", repeat: true })).toBe(false);
  expect(ids()).toEqual(["text", "image", "grid"]);

  press({ key: "Delete" });
  // Redo and other Ctrl shortcuts aren't undo.
  expect(press({ key: "z", ctrlKey: true, shiftKey: true })).toBe(false);
  expect(press({ key: "y", ctrlKey: true })).toBe(false);
  expect(press({ key: "z" })).toBe(false);
  expect(ids()).toEqual(["text", "grid"]);

  // Something on the page already handled it.
  const handled = (event: KeyboardEvent) => event.preventDefault();
  document.body.addEventListener("keydown", handled);
  press({ key: "z", ctrlKey: true });
  document.body.removeEventListener("keydown", handled);
  expect(ids()).toEqual(["text", "grid"]);
});

test("does nothing while turned off, or once unmounted", () => {
  const off = setup(false);
  off.select("image");
  expect(off.press({ key: "Delete" })).toBe(false);
  expect(off.ids()).toEqual(["text", "image", "grid"]);
  off.view.unmount();

  const on = setup();
  on.select("image");
  on.view.unmount();
  expect(on.press({ key: "Delete" })).toBe(false);
  expect(on.ids()).toEqual(["text", "image", "grid"]);
});
