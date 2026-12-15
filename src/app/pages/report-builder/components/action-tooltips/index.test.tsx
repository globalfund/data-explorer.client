import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ActionTooltips } from ".";
import {
  ENTER_DELAY,
  ENTER_NEXT_DELAY,
  findActionButton,
  getActionName,
} from "./utils";

// jsdom has no PointerEvent, so build one from a MouseEvent.
const pointer = (
  type: "pointerover" | "pointerout" | "pointerdown",
  target: Element,
  init: MouseEventInit & { pointerType?: string } = {},
) => {
  const { pointerType = "mouse", ...rest } = init;
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    ...rest,
  });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  act(() => {
    target.dispatchEvent(event);
  });
};

const hover = (el: Element) => pointer("pointerover", el);
const leave = (el: Element) =>
  pointer("pointerout", el, { relatedTarget: document.body });

const wait = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

const tooltip = () => screen.queryByRole("tooltip", { hidden: true });

const setup = () =>
  render(
    <div>
      <ActionTooltips />
      <button type="button" aria-label="Underline">
        <svg />
      </button>
      <button type="button">Preview</button>
      <button type="button" aria-label="Strikethrough" />
      <button type="button" role="tab" aria-label="Style">
        <svg />
      </button>
      <button type="button" role="menuitem">
        Rename
      </button>
      <div data-no-action-tooltip>
        <button type="button" aria-label="Has its own tooltip" />
      </div>
      <div role="button" aria-roledescription="draggable" data-testid="drag">
        Chart title and all its labels
        <button type="button" aria-label="Chart options" />
      </div>
    </div>,
  );

const tabTo = (el: HTMLElement) => {
  fireEvent.keyDown(document.body, { key: "Tab" });
  act(() => el.focus());
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("getActionName", () => {
  const hosts: HTMLElement[] = [];
  const make = (html: string) => {
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.appendChild(host);
    hosts.push(host);
    return host.firstElementChild as HTMLElement;
  };

  afterEach(() => {
    hosts.splice(0).forEach((host) => host.remove());
  });

  it("prefers data-tooltip, then aria-label, then text, then title", () => {
    expect(
      getActionName(make('<button data-tooltip="A" aria-label="B">C</button>')),
    ).toBe("A");
    expect(getActionName(make('<button aria-label="B">C</button>'))).toBe("B");
    expect(getActionName(make("<button>  Use \n this   chart </button>"))).toBe(
      "Use this chart",
    );
    expect(getActionName(make('<button title="D"></button>'))).toBe("D");
    expect(getActionName(make("<button><svg></svg></button>"))).toBe("");
  });

  it("reads aria-labelledby", () => {
    make('<span id="lbl-a">Close</span>');
    expect(
      getActionName(make('<button aria-labelledby="lbl-a"></button>')),
    ).toBe("Close");
  });
});

describe("findActionButton", () => {
  it("finds buttons and tabs around an icon, and skips menu items and opted-out areas", () => {
    const { container } = setup();
    const svg = container.querySelector("svg") as SVGElement;
    expect(findActionButton(svg)).toBe(screen.getByLabelText("Underline"));
    const tab = screen.getByRole("tab");
    expect(findActionButton(tab.querySelector("svg"))).toBe(tab);
    expect(findActionButton(screen.getByRole("menuitem"))).toBeNull();
    expect(
      findActionButton(screen.getByLabelText("Has its own tooltip")),
    ).toBeNull();
    expect(findActionButton(container.firstElementChild)).toBeNull();
  });

  it("skips drag surfaces but not the buttons inside them", () => {
    setup();
    expect(findActionButton(screen.getByTestId("drag"))).toBeNull();
    expect(findActionButton(screen.getByLabelText("Chart options"))).toBe(
      screen.getByLabelText("Chart options"),
    );
  });
});

describe("ActionTooltips", () => {
  it("names the button after the pointer rests on it for a second", () => {
    const { container } = setup();
    hover(container.querySelector("svg") as SVGElement);
    wait(ENTER_DELAY - 1);
    expect(tooltip()).toBeNull();
    wait(1);
    expect(tooltip()).toHaveTextContent("Underline");
  });

  it("shows the visible label of a text button", () => {
    setup();
    hover(screen.getByText("Preview"));
    wait(ENTER_DELAY);
    expect(tooltip()).toHaveTextContent("Preview");
  });

  it("hides when the pointer leaves", () => {
    setup();
    const button = screen.getByLabelText("Underline");
    hover(button);
    wait(ENTER_DELAY);
    expect(tooltip()).toBeInTheDocument();
    leave(button);
    wait(500);
    expect(tooltip()).toBeNull();
  });

  it("doesn't show if the pointer leaves before the delay", () => {
    setup();
    const button = screen.getByLabelText("Underline");
    hover(button);
    wait(ENTER_DELAY / 2);
    leave(button);
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
  });

  it("shows the next button's name quickly once one has been shown", () => {
    setup();
    const underline = screen.getByLabelText("Underline");
    hover(underline);
    wait(ENTER_DELAY);
    leave(underline);
    hover(screen.getByLabelText("Strikethrough"));
    wait(ENTER_NEXT_DELAY);
    expect(tooltip()).toHaveTextContent("Strikethrough");
  });

  it("hides on click and stays hidden until the pointer comes back", () => {
    setup();
    const button = screen.getByLabelText("Underline");
    hover(button);
    wait(ENTER_DELAY);
    pointer("pointerdown", button);
    wait(500);
    expect(tooltip()).toBeNull();
    hover(button.firstElementChild as Element);
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
    leave(button);
    hover(button);
    wait(ENTER_DELAY);
    expect(tooltip()).toHaveTextContent("Underline");
  });

  it("ignores touch", () => {
    setup();
    pointer("pointerover", screen.getByLabelText("Underline"), {
      pointerType: "touch",
    });
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
  });

  it("ignores buttons that are dragged over", () => {
    setup();
    pointer("pointerover", screen.getByLabelText("Underline"), { buttons: 1 });
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
  });

  it("shows on keyboard focus and hides when focus moves away", () => {
    setup();
    tabTo(screen.getByLabelText("Underline"));
    wait(ENTER_DELAY);
    expect(tooltip()).toHaveTextContent("Underline");
    tabTo(screen.getByText("Preview"));
    wait(500);
    expect(tooltip()).toHaveTextContent("Preview");
    act(() => (document.activeElement as HTMLElement).blur());
    wait(500);
    expect(tooltip()).toBeNull();
  });

  it("doesn't show when focus comes from a click", () => {
    setup();
    const button = screen.getByLabelText("Underline");
    pointer("pointerdown", button);
    act(() => button.focus());
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
  });

  it("closes with Escape without closing what's behind it", () => {
    const outer = jest.fn();
    document.body.addEventListener("keydown", outer);
    setup();
    const button = screen.getByLabelText("Underline");
    tabTo(button);
    wait(ENTER_DELAY);
    outer.mockClear();

    fireEvent.keyDown(button, { key: "Escape" });
    wait(500);
    expect(tooltip()).toBeNull();
    expect(outer).not.toHaveBeenCalled();

    // With no tooltip showing, Escape goes through as usual.
    fireEvent.keyDown(button, { key: "Escape" });
    expect(outer).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("keydown", outer);
  });

  it("hides a hover tooltip when the user types", () => {
    setup();
    hover(screen.getByLabelText("Underline"));
    wait(ENTER_DELAY);
    fireEvent.keyDown(document.body, { key: "a" });
    wait(500);
    expect(tooltip()).toBeNull();
  });

  it("hides when its button is removed", async () => {
    const Toggle = () => {
      const [shown, setShown] = React.useState(true);
      return (
        <div>
          <ActionTooltips />
          {shown && <button type="button" aria-label="Remove me" />}
          <button type="button" onClick={() => setShown(false)}>
            Remove
          </button>
        </div>
      );
    };
    render(<Toggle />);
    hover(screen.getByLabelText("Remove me"));
    wait(ENTER_DELAY);
    expect(tooltip()).toHaveTextContent("Remove me");
    // The removal is seen by a MutationObserver, whose callback is a microtask.
    await act(async () => screen.getByText("Remove").click());
    wait(500);
    expect(tooltip()).toBeNull();
  });

  it("does nothing for opted-out buttons", () => {
    setup();
    hover(screen.getByLabelText("Has its own tooltip"));
    wait(ENTER_DELAY);
    expect(tooltip()).toBeNull();
  });
});
