import { describe, expect, it } from "vitest";
import {
  DRAG_THRESHOLD_PX,
  dragScrollLeft,
  hasDragStarted,
  keyToDirection,
  pageScrollAmount,
  scrollEdges,
} from "../row-scroll";

describe("hasDragStarted", () => {
  it("treats small movements as a click", () => {
    expect(hasDragStarted(100, 100 + DRAG_THRESHOLD_PX)).toBe(false);
    expect(hasDragStarted(100, 100 - DRAG_THRESHOLD_PX)).toBe(false);
  });
  it("starts a drag past the threshold in either direction", () => {
    expect(hasDragStarted(100, 100 + DRAG_THRESHOLD_PX + 1)).toBe(true);
    expect(hasDragStarted(100, 100 - DRAG_THRESHOLD_PX - 1)).toBe(true);
  });
});

describe("dragScrollLeft", () => {
  it("moves content with the pointer", () => {
    expect(dragScrollLeft(500, 200, 150)).toBe(550);
    expect(dragScrollLeft(500, 200, 260)).toBe(440);
  });
});

describe("keyToDirection", () => {
  it("maps arrow keys and ignores others", () => {
    expect(keyToDirection("ArrowLeft")).toBe(-1);
    expect(keyToDirection("ArrowRight")).toBe(1);
    expect(keyToDirection("Enter")).toBeUndefined();
  });
});

describe("pageScrollAmount", () => {
  it("scrolls a viewport minus one card", () => {
    expect(pageScrollAmount(1200, 241)).toBe(959);
  });
  it("never scrolls less than one card", () => {
    expect(pageScrollAmount(300, 241)).toBe(241);
    expect(pageScrollAmount(0, 241)).toBe(241);
  });
});

describe("scrollEdges", () => {
  it("reports both edges at start, middle and end", () => {
    expect(scrollEdges(0, 500, 2000)).toEqual({
      canScrollLeft: false,
      canScrollRight: true,
    });
    expect(scrollEdges(700, 500, 2000)).toEqual({
      canScrollLeft: true,
      canScrollRight: true,
    });
    expect(scrollEdges(1500, 500, 2000)).toEqual({
      canScrollLeft: true,
      canScrollRight: false,
    });
  });
  it("reports no scrolling when content fits", () => {
    expect(scrollEdges(0, 500, 400)).toEqual({
      canScrollLeft: false,
      canScrollRight: false,
    });
  });
});
