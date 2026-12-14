import { describe, expect, it } from "vitest";

import type { TripDetail } from "@/lib/adventurelog/client";
import { toTripDisplay } from "@/lib/travel/display";

const DETAIL: TripDetail = {
  id: "trip-1",
  name: "Big Sur",
  description: "Coast weekend",
  startDate: "2027-03-01",
  endDate: "2027-03-03",
  dayCount: 1,
  status: "upcoming",
  days: [
    {
      id: "day-1",
      index: 1,
      date: "2027-03-01",
      name: "Arrival",
      description: null,
      items: [
        {
          id: "item-1",
          contentType: "location",
          objectId: "loc-1",
          objectName: "Bixby Bridge",
          dayIndex: 1,
          order: 0,
          startTime: null,
          endTime: null,
        },
        {
          id: "item-2",
          contentType: "note",
          objectId: "note-1",
          objectName: "Book dinner",
          dayIndex: 1,
          order: 1,
          startTime: null,
          endTime: null,
        },
      ],
    },
  ],
  notes: [
    {
      id: "note-1",
      name: "Book dinner",
      content: "Nepenthe at sunset",
      date: "2027-03-01",
    },
  ],
  checklists: [
    {
      id: "list-1",
      name: "Packing",
      items: [{ id: "ci-1", name: "Tent", isChecked: true }],
    },
  ],
  lodging: [],
  transport: [],
  locations: [],
};

describe("trip display model", () => {
  it("keeps notes when showNotes is true", () => {
    const display = toTripDisplay(DETAIL, { showNotes: true });

    expect(display.notes).toHaveLength(1);
    expect(display.days[0]?.items).toHaveLength(2);
    expect(display.days[0]?.items[0]).not.toHaveProperty("dayIndex");
    expect(display.checklists).toEqual(DETAIL.checklists);
  });

  it("strips top-level and day notes when showNotes is false", () => {
    const display = toTripDisplay(DETAIL, { showNotes: false });

    expect(display.notes).toEqual([]);
    expect(display.days[0]?.items.map((item) => item.contentType)).toEqual([
      "location",
    ]);
  });
});
