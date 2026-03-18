import { StrictMode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

describe("App", () => {
  it("commits a single L press to one e in StrictMode", () => {
    vi.useFakeTimers();

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    act(() => {
      fireEvent.keyDown(window, { key: "f" });
      fireEvent.keyUp(window, { key: "f" });
      vi.advanceTimersByTime(151);
      vi.advanceTimersByTime(600);
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^e$/);
    expect(outputBox).not.toHaveTextContent("ee");

    vi.useRealTimers();
  });

  it("commits a simultaneous F and K press to a", () => {
    vi.useFakeTimers();

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    act(() => {
      fireEvent.keyDown(window, { key: "f" });
      vi.advanceTimersByTime(50);
      fireEvent.keyDown(window, { key: "k" });
      fireEvent.keyUp(window, { key: "f" });
      fireEvent.keyUp(window, { key: "k" });
      vi.advanceTimersByTime(600);
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^a$/);

    vi.useRealTimers();
  });

  it("uses FF as backspace", () => {
    vi.useFakeTimers();

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    act(() => {
      fireEvent.keyDown(window, { key: "f" });
      fireEvent.keyUp(window, { key: "f" });
      vi.advanceTimersByTime(151);
      vi.advanceTimersByTime(600);

      fireEvent.keyDown(window, { key: "f" });
      fireEvent.keyUp(window, { key: "f" });
      vi.advanceTimersByTime(151);
      fireEvent.keyDown(window, { key: "f" });
      fireEvent.keyUp(window, { key: "f" });
      vi.advanceTimersByTime(151);
      vi.advanceTimersByTime(600);
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent("Your text appears here");

    vi.useRealTimers();
  });
});
