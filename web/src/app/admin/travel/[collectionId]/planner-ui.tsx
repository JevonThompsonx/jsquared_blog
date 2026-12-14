import type {
  PlaceSearchResult,
  RecommendedPlace,
  TripChecklist,
  TripLodging,
  TripNote,
  TripPlanDay,
  TripTransport,
} from "@/lib/adventurelog/client";
import { RECOMMENDATION_CATEGORIES } from "@/lib/adventurelog/client";

import {
  addStopAction,
  createChecklistAction,
  createDayAction,
  createLodgingAction,
  createNoteAction,
  createTransportAction,
  deleteStopAction,
  moveStopAction,
  toggleChecklistItemAction,
  updateItemTimesAction,
} from "./actions";

const CARD_CLASS =
  "rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl";
const INPUT_CLASS =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-2 text-sm text-[var(--text-primary)]";
const PRIMARY_BUTTON_CLASS =
  "rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]";
const SUBTLE_BUTTON_CLASS =
  "rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]";

const KIND_LABELS: Record<string, string> = {
  location: "Stop",
  lodging: "Lodging",
  transportation: "Transport",
  note: "Note",
  checklist: "Checklist",
  visit: "Visit",
};

const TRANSPORT_TYPES = [
  "car",
  "motorcycle",
  "plane",
  "train",
  "bus",
  "boat",
  "bike",
  "walking",
  "other",
] as const;

function formatWindow(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  if (start && end) return `${start} → ${end}`;
  return start ?? end;
}

function HiddenTrip({ collectionId }: { collectionId: string }) {
  return <input name="collectionId" type="hidden" value={collectionId} />;
}

function ItemRow({
  collectionId,
  dayIndex,
  item,
  position,
}: {
  collectionId: string;
  dayIndex: number;
  item: TripPlanDay["items"][number];
  position: number;
}) {
  const order = item.order ?? position;
  const label = item.objectName ?? item.objectId;

  return (
    <li className="rounded-lg bg-[var(--background)] px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
            {KIND_LABELS[item.contentType] ?? item.contentType}
          </span>
          <span className="truncate text-[var(--text-primary)]">{label}</span>
          {item.startTime ? (
            <span className="text-xs text-[var(--text-secondary)]">
              {item.startTime}
              {item.endTime ? `–${item.endTime}` : ""}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          {order > 0 ? (
            <form action={moveStopAction}>
              <HiddenTrip collectionId={collectionId} />
              <input name="itemId" type="hidden" value={item.id} />
              <input name="dayIndex" type="hidden" value={dayIndex} />
              <input name="order" type="hidden" value={order - 1} />
              <button
                aria-label={`Move ${label} up`}
                className={SUBTLE_BUTTON_CLASS}
                type="submit"
              >
                ↑
              </button>
            </form>
          ) : null}
          <form action={moveStopAction}>
            <HiddenTrip collectionId={collectionId} />
            <input name="itemId" type="hidden" value={item.id} />
            <input name="dayIndex" type="hidden" value={dayIndex} />
            <input name="order" type="hidden" value={order + 1} />
            <button
              aria-label={`Move ${label} down`}
              className={SUBTLE_BUTTON_CLASS}
              type="submit"
            >
              ↓
            </button>
          </form>
        </div>
      </div>

      <details className="mt-1">
        <summary className="cursor-pointer text-xs text-[var(--text-secondary)]">
          Times and removal
        </summary>
        <form
          action={updateItemTimesAction}
          className="mt-2 flex flex-wrap items-end gap-2"
        >
          <HiddenTrip collectionId={collectionId} />
          <input name="itemId" type="hidden" value={item.id} />
          <input name="dayIndex" type="hidden" value={dayIndex} />
          <input name="order" type="hidden" value={order} />
          <label className="text-xs text-[var(--text-secondary)]">
            Start
            <input
              className="ml-1 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1 text-xs text-[var(--text-primary)]"
              defaultValue={item.startTime ?? ""}
              name="startTime"
              type="time"
            />
          </label>
          <label className="text-xs text-[var(--text-secondary)]">
            End
            <input
              className="ml-1 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1 text-xs text-[var(--text-primary)]"
              defaultValue={item.endTime ?? ""}
              name="endTime"
              type="time"
            />
          </label>
          <button className={SUBTLE_BUTTON_CLASS} type="submit">
            Save times
          </button>
        </form>
        <details className="mt-2">
          <summary
            aria-label={`Remove ${label}`}
            className="cursor-pointer text-xs text-[var(--text-secondary)]"
          >
            Remove
          </summary>
          <form
            action={deleteStopAction}
            className="mt-2 flex items-center gap-2"
          >
            <HiddenTrip collectionId={collectionId} />
            <input name="itemId" type="hidden" value={item.id} />
            <span className="text-xs text-[var(--text-secondary)]">
              Remove {label} from the plan?
            </span>
            <button
              className="rounded-full border border-red-500/40 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400"
              type="submit"
            >
              Yes, remove
            </button>
          </form>
        </details>
      </details>
    </li>
  );
}

export function DayPlan({
  collectionId,
  days,
  dayCount,
}: {
  collectionId: string;
  days: TripPlanDay[];
  dayCount: number | null;
}) {
  return (
    <section aria-labelledby="day-plan-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="day-plan-heading"
      >
        Day plan
      </h2>

      {days.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--text-secondary)]">
          No days yet. Add the first day below, then fill it with stops.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {days.map((day) => (
            <section key={day.id}>
              <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--accent)]">
                Day {day.index}
                {day.date ? ` · ${day.date}` : ""}
                {day.name ? ` · ${day.name}` : ""}
              </h3>
              {day.items.length === 0 ? (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Nothing planned.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {day.items.map((item, position) => (
                    <ItemRow
                      key={item.id}
                      collectionId={collectionId}
                      dayIndex={day.index}
                      item={item}
                      position={position}
                    />
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      <form
        action={createDayAction}
        className="mt-6 flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-4"
      >
        <HiddenTrip collectionId={collectionId} />
        <label className="text-xs text-[var(--text-secondary)]">
          New day name (optional)
          <input className={INPUT_CLASS} maxLength={200} name="name" />
        </label>
        <label className="text-xs text-[var(--text-secondary)]">
          Position
          <input
            className="ml-1 w-20 rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-2 text-sm text-[var(--text-primary)]"
            defaultValue={(dayCount ?? days.length) + 1}
            min={1}
            name="position"
            type="number"
          />
        </label>
        <button className={PRIMARY_BUTTON_CLASS} type="submit">
          Add day
        </button>
      </form>
    </section>
  );
}

function PlaceRows({
  collectionId,
  days,
  places,
  dayIndex,
}: {
  collectionId: string;
  days: TripPlanDay[];
  places: PlaceSearchResult[];
  dayIndex?: number | null;
}) {
  return (
    <ul className="mt-3 space-y-2">
      {places.map((place, index) => {
        const canAdd = place.latitude !== null && place.longitude !== null;
        return (
          <li
            key={`${place.placeId ?? place.name}-${index}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--text-primary)]">
                {place.name}
              </p>
              {place.displayName ? (
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {place.displayName}
                </p>
              ) : null}
            </div>
            {canAdd ? (
              <form
                action={addStopAction}
                className="flex flex-wrap items-center gap-2"
              >
                <HiddenTrip collectionId={collectionId} />
                <input name="name" type="hidden" value={place.name} />
                <input
                  name="latitude"
                  type="hidden"
                  value={place.latitude ?? ""}
                />
                <input
                  name="longitude"
                  type="hidden"
                  value={place.longitude ?? ""}
                />
                <select
                  aria-label={`Day for ${place.name}`}
                  className="rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                  defaultValue={dayIndex ?? days[0]?.index ?? ""}
                  name="dayIndex"
                >
                  {days.map((day) => (
                    <option key={day.id} value={day.index}>
                      Day {day.index}
                      {day.date ? ` · ${day.date}` : ""}
                    </option>
                  ))}
                  <option value="">Ideas (no day)</option>
                </select>
                <button className={SUBTLE_BUTTON_CLASS} type="submit">
                  Add stop
                </button>
              </form>
            ) : (
              <span className="text-xs text-[var(--text-secondary)]">
                No coordinates
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function AddStopPanel({
  collectionId,
  days,
  query,
  results,
  searchFailed,
}: {
  collectionId: string;
  days: TripPlanDay[];
  query: string;
  results: PlaceSearchResult[];
  searchFailed: boolean;
}) {
  return (
    <section aria-labelledby="add-stop-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="add-stop-heading"
      >
        Add a stop
      </h2>
      <form className="mt-3 flex gap-2" method="get">
        <input
          className={INPUT_CLASS}
          defaultValue={query}
          name="q"
          placeholder="Search a city, museum, restaurant…"
          type="search"
        />
        <button className={PRIMARY_BUTTON_CLASS} type="submit">
          Search
        </button>
      </form>

      {searchFailed ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]" role="status">
          Place search is temporarily unavailable.
        </p>
      ) : query ? (
        results.length > 0 ? (
          <PlaceRows collectionId={collectionId} days={days} places={results} />
        ) : (
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            No places matched. Try a different name.
          </p>
        )
      ) : (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Search for a place to add it to the plan.
        </p>
      )}
    </section>
  );
}

export function RecommendationsPanel({
  collectionId,
  days,
  dayIndex,
  category,
  recommendations,
  failed,
  hasCoordinates,
}: {
  collectionId: string;
  days: TripPlanDay[];
  dayIndex: number | null;
  category: string;
  recommendations: RecommendedPlace[];
  failed: boolean;
  hasCoordinates: boolean;
}) {
  return (
    <section aria-labelledby="recommend-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="recommend-heading"
      >
        Recommended stops
      </h2>
      <form className="mt-3 flex flex-wrap items-end gap-2" method="get">
        <label className="text-xs text-[var(--text-secondary)]">
          Category
          <select
            className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            defaultValue={category || "attractions"}
            name="category"
          >
            {RECOMMENDATION_CATEGORIES.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-[var(--text-secondary)]">
          Near day
          <select
            className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            defaultValue={dayIndex ?? days[0]?.index ?? ""}
            name="day"
          >
            {days.map((day) => (
              <option key={day.id} value={day.index}>
                Day {day.index}
                {day.date ? ` · ${day.date}` : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          className={SUBTLE_BUTTON_CLASS}
          disabled={days.length === 0}
          type="submit"
        >
          Find nearby
        </button>
      </form>

      {failed ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]" role="status">
          Recommendations are unavailable right now.
        </p>
      ) : !hasCoordinates ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Add a stop with a location first, so there is a point to search
          around.
        </p>
      ) : recommendations.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Pick a category and day, then find nearby places.
        </p>
      ) : (
        <PlaceRows
          collectionId={collectionId}
          dayIndex={dayIndex}
          days={days}
          places={recommendations.map((place) => ({
            name: place.name,
            displayName: place.address,
            latitude: place.latitude,
            longitude: place.longitude,
            placeId: place.id,
            type: place.category,
            category: place.category,
            provider: null,
          }))}
        />
      )}
    </section>
  );
}

export function NotesPanel({
  collectionId,
  notes,
}: {
  collectionId: string;
  notes: TripNote[];
}) {
  return (
    <section aria-labelledby="notes-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="notes-heading"
      >
        Notes
      </h2>
      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          No notes yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="rounded-xl border border-[var(--border)] p-3 text-sm"
            >
              <p className="font-semibold text-[var(--text-primary)]">
                {note.name}
              </p>
              {note.content ? (
                <p className="mt-1 whitespace-pre-line text-[var(--text-secondary)]">
                  {note.content}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <form action={createNoteAction} className="mt-4 space-y-2">
        <HiddenTrip collectionId={collectionId} />
        <input
          className={INPUT_CLASS}
          maxLength={200}
          name="name"
          placeholder="Note title"
          required
        />
        <textarea
          className={INPUT_CLASS}
          name="content"
          placeholder="Note text"
          rows={2}
        />
        <button className={SUBTLE_BUTTON_CLASS} type="submit">
          Add note
        </button>
      </form>
    </section>
  );
}

export function ChecklistsPanel({
  collectionId,
  checklists,
}: {
  collectionId: string;
  checklists: TripChecklist[];
}) {
  return (
    <section aria-labelledby="checklists-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="checklists-heading"
      >
        Checklists
      </h2>
      {checklists.map((checklist) => (
        <div key={checklist.id} className="mt-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--accent)]">
            {checklist.name}
          </h3>
          <ul className="mt-1 space-y-1">
            {checklist.items.map((item) => (
              <li key={item.id}>
                <form action={toggleChecklistItemAction}>
                  <HiddenTrip collectionId={collectionId} />
                  <input
                    name="checklistId"
                    type="hidden"
                    value={checklist.id}
                  />
                  <input name="itemId" type="hidden" value={item.id} />
                  <button
                    className="flex w-full items-center gap-2 py-0.5 text-left text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    type="submit"
                  >
                    <span aria-hidden="true" className="text-[var(--accent)]">
                      {item.isChecked ? "✓" : "☐"}
                    </span>
                    <span className={item.isChecked ? "line-through" : ""}>
                      {item.name}
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form action={createChecklistAction} className="mt-4 space-y-2">
        <HiddenTrip collectionId={collectionId} />
        <input
          className={INPUT_CLASS}
          maxLength={200}
          name="name"
          placeholder="Checklist name"
          required
        />
        <textarea
          className={INPUT_CLASS}
          name="items"
          placeholder="One item per line"
          rows={2}
        />
        <button className={SUBTLE_BUTTON_CLASS} type="submit">
          Add checklist
        </button>
      </form>
    </section>
  );
}

export function LodgingPanel({
  collectionId,
  lodging,
}: {
  collectionId: string;
  lodging: TripLodging[];
}) {
  return (
    <section aria-labelledby="lodging-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="lodging-heading"
      >
        Lodging
      </h2>
      {lodging.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          No lodging yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {lodging.map((entry) => {
            const window = formatWindow(entry.checkIn, entry.checkOut);
            return (
              <li
                key={entry.id}
                className="rounded-xl border border-[var(--border)] p-3"
              >
                <p className="font-semibold text-[var(--text-primary)]">
                  {entry.name}
                </p>
                {entry.location ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {entry.location}
                  </p>
                ) : null}
                {window ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {window}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <form action={createLodgingAction} className="mt-4 space-y-2">
        <HiddenTrip collectionId={collectionId} />
        <input
          className={INPUT_CLASS}
          maxLength={200}
          name="name"
          placeholder="Lodging name"
          required
        />
        <input
          className={INPUT_CLASS}
          maxLength={200}
          name="location"
          placeholder="Address or area"
        />
        <div className="flex flex-wrap gap-2">
          <label className="text-xs text-[var(--text-secondary)]">
            Check-in
            <input
              className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
              name="checkIn"
              type="datetime-local"
            />
          </label>
          <label className="text-xs text-[var(--text-secondary)]">
            Check-out
            <input
              className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--card-bg)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
              name="checkOut"
              type="datetime-local"
            />
          </label>
        </div>
        <button className={SUBTLE_BUTTON_CLASS} type="submit">
          Add lodging
        </button>
      </form>
    </section>
  );
}

export function TransportPanel({
  collectionId,
  transport,
}: {
  collectionId: string;
  transport: TripTransport[];
}) {
  return (
    <section aria-labelledby="transport-heading" className={CARD_CLASS}>
      <h2
        className="text-xl font-semibold text-[var(--text-primary)]"
        id="transport-heading"
      >
        Transport
      </h2>
      {transport.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          No transport yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {transport.map((entry) => {
            const route =
              entry.fromLocation || entry.toLocation
                ? [entry.fromLocation, entry.toLocation]
                    .filter(Boolean)
                    .join(" → ")
                : null;
            const window = formatWindow(entry.date, entry.endDate);
            return (
              <li
                key={entry.id}
                className="rounded-xl border border-[var(--border)] p-3"
              >
                <p className="font-semibold text-[var(--text-primary)]">
                  {entry.type ? `${entry.type} · ` : ""}
                  {entry.name}
                </p>
                {route ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {route}
                  </p>
                ) : null}
                {window ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    {window}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <form action={createTransportAction} className="mt-4 space-y-2">
        <HiddenTrip collectionId={collectionId} />
        <input
          className={INPUT_CLASS}
          maxLength={200}
          name="name"
          placeholder="Transport name"
          required
        />
        <select className={INPUT_CLASS} name="type" required>
          {TRANSPORT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <input
            className={INPUT_CLASS}
            maxLength={200}
            name="fromLocation"
            placeholder="From"
          />
          <input
            className={INPUT_CLASS}
            maxLength={200}
            name="toLocation"
            placeholder="To"
          />
        </div>
        <input className={INPUT_CLASS} name="date" type="datetime-local" />
        <button className={SUBTLE_BUTTON_CLASS} type="submit">
          Add transport
        </button>
      </form>
    </section>
  );
}
