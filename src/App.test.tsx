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

  it("commits a simultaneous F and J press to a", () => {
    vi.useFakeTimers();

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    act(() => {
      fireEvent.keyDown(window, { key: "f" });
      vi.advanceTimersByTime(50);
      fireEvent.keyDown(window, { key: "j" });
      fireEvent.keyUp(window, { key: "f" });
      fireEvent.keyUp(window, { key: "j" });
      vi.advanceTimersByTime(600);
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^a$/);

    vi.useRealTimers();
  });

  it("uses K to finish the current sequence immediately", () => {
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
      fireEvent.keyDown(window, { key: "k" });
      fireEvent.keyUp(window, { key: "k" });
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^e$/);

    vi.useRealTimers();
  });

  it("maps FF to o", () => {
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
      fireEvent.keyDown(window, { key: "f" });
      fireEvent.keyUp(window, { key: "f" });
      vi.advanceTimersByTime(151);
      vi.advanceTimersByTime(600);
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^o$/);
 
    vi.useRealTimers();
  });

  it("uses DD as backspace", () => {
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

      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });
      vi.advanceTimersByTime(220);
      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent("Your text appears here");

    vi.useRealTimers();
  });

  it("supports repeated DD backspaces", () => {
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
      fireEvent.keyDown(window, { key: "k" });
      fireEvent.keyUp(window, { key: "k" });

      fireEvent.keyDown(window, { key: "j" });
      fireEvent.keyUp(window, { key: "j" });
      vi.advanceTimersByTime(151);
      fireEvent.keyDown(window, { key: "k" });
      fireEvent.keyUp(window, { key: "k" });

      fireEvent.keyDown(window, { key: "j" });
      fireEvent.keyUp(window, { key: "j" });
      vi.advanceTimersByTime(151);
      fireEvent.keyDown(window, { key: "k" });
      fireEvent.keyUp(window, { key: "k" });

      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });
      vi.advanceTimersByTime(220);
      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });

      vi.advanceTimersByTime(220);

      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });
      vi.advanceTimersByTime(220);
      fireEvent.keyDown(window, { key: "d" });
      fireEvent.keyUp(window, { key: "d" });
    });

    const outputBox = screen.getByText("Output").nextElementSibling as HTMLElement;

    expect(outputBox).toHaveTextContent(/^e$/);

    vi.useRealTimers();
  });
});
