import type { TripDetail } from "@/lib/adventurelog/client";

export type TripDisplayItem = {
  id: string;
  contentType: string;
  objectId: string;
  objectName: string | null;
  startTime: string | null;
  endTime: string | null;
};

export type TripDisplayDay = {
  id: string;
  index: number;
  date: string | null;
  name: string | null;
  description: string | null;
  items: TripDisplayItem[];
};

export type TripDisplayNote = {
  id: string;
  name: string;
  content: string | null;
  date: string | null;
};

export type TripDisplayChecklistItem = {
  id: string;
  name: string;
  isChecked: boolean;
};

export type TripDisplayChecklist = {
  id: string;
  name: string;
  items: TripDisplayChecklistItem[];
};

export type TripDisplayLodging = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  checkIn: string | null;
  checkOut: string | null;
};

export type TripDisplayTransport = {
  id: string;
  type: string | null;
  name: string;
  description: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  date: string | null;
  endDate: string | null;
  flightNumber: string | null;
};

export type TripDisplay = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
  status: string | null;
  days: TripDisplayDay[];
  notes: TripDisplayNote[];
  checklists: TripDisplayChecklist[];
  lodging: TripDisplayLodging[];
  transport: TripDisplayTransport[];
};

/**
 * The JSON-serializable, display-filtered trip model used both for the trip
 * page and for the IndexedDB offline cache. Notes are removed here (both the
 * collection's notes and note itinerary items) when the publish flags hide
 * them, so the cache can never leak a hidden note.
 */
export function toTripDisplay(
  trip: TripDetail,
  options: { showNotes: boolean },
): TripDisplay {
  return {
    id: trip.id,
    name: trip.name,
    description: trip.description,
    startDate: trip.startDate,
    endDate: trip.endDate,
    dayCount: trip.dayCount,
    status: trip.status,
    days: trip.days.map((day) => ({
      id: day.id,
      index: day.index,
      date: day.date,
      name: day.name,
      description: day.description,
      items: day.items
        .filter((item) => options.showNotes || item.contentType !== "note")
        .map((item) => ({
          id: item.id,
          contentType: item.contentType,
          objectId: item.objectId,
          objectName: item.objectName,
          startTime: item.startTime,
          endTime: item.endTime,
        })),
    })),
    notes: options.showNotes
      ? trip.notes.map((note) => ({
          id: note.id,
          name: note.name,
          content: note.content,
          date: note.date,
        }))
      : [],
    checklists: trip.checklists.map((checklist) => ({
      id: checklist.id,
      name: checklist.name,
      items: checklist.items.map((item) => ({
        id: item.id,
        name: item.name,
        isChecked: item.isChecked,
      })),
    })),
    lodging: trip.lodging.map((lodging) => ({ ...lodging })),
    transport: trip.transport.map((transport) => ({ ...transport })),
  };
}
