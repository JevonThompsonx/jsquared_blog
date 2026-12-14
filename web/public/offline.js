(function () {
  "use strict";

  var DB_NAME = "j2-travel-offline";
  var STORE_NAME = "trips";
  var DB_VERSION = 1;

  var KIND_LABELS = {
    location: "Stop",
    lodging: "Lodging",
    transportation: "Transport",
    note: "Note",
    checklist: "Checklist",
    visit: "Visit",
  };

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      var request;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "slug" });
        }
      };
      request.onsuccess = function () {
        resolve(request.result);
      };
      request.onerror = function () {
        reject(request.error || new Error("IndexedDB open failed"));
      };
      request.onblocked = function () {
        reject(new Error("IndexedDB blocked"));
      };
    });
  }

  function readStore(mode, action) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          var tx = db.transaction(STORE_NAME, mode);
          var store = tx.objectStore(STORE_NAME);
          var result = action(store);
          tx.oncomplete = function () {
            db.close();
            resolve(result.value);
          };
          tx.onerror = function () {
            db.close();
            reject(tx.error || new Error("IndexedDB transaction failed"));
          };
          tx.onabort = function () {
            db.close();
            reject(tx.error || new Error("IndexedDB transaction aborted"));
          };
        } catch (error) {
          db.close();
          reject(error);
        }
      });
    });
  }

  function getCachedTrip(slug) {
    var holder = { value: null };
    return readStore("readonly", function (store) {
      var request = store.get(slug);
      request.onsuccess = function () {
        holder.value = request.result || null;
      };
      return holder;
    });
  }

  function listCachedTrips() {
    var holder = { value: [] };
    return readStore("readonly", function (store) {
      var request = store.getAll();
      request.onsuccess = function () {
        holder.value = (request.result || []).slice().sort(function (a, b) {
          return String(b.fetchedAt).localeCompare(String(a.fetchedAt));
        });
      };
      return holder;
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function formatRange(start, end) {
    if (!start) return "No dates yet";
    if (!end || end === start) return start;
    return start + " → " + end;
  }

  function formatWindow(start, end) {
    if (!start && !end) return null;
    if (start && end) return start + " → " + end;
    return start || end;
  }

  function buildStalenessBanner(fetchedAt) {
    var banner = el("div", "offline-banner");
    banner.setAttribute("role", "status");
    banner.appendChild(
      el("p", "offline-banner-title", "Offline — showing cached trip data."),
    );
    var detail = el("p", "offline-banner-detail");
    detail.appendChild(document.createTextNode("Fetched at "));
    var time = el("time", null, fetchedAt);
    time.setAttribute("datetime", fetchedAt);
    detail.appendChild(time);
    detail.appendChild(
      document.createTextNode(". Reconnect and refresh to update."),
    );
    banner.appendChild(detail);
    return banner;
  }

  function buildRefreshAction() {
    var wrap = el("div", "offline-actions");
    var status = el("span", "offline-status");

    function update() {
      wrap.innerHTML = "";
      if (navigator.onLine) {
        status.textContent = "Back online.";
        wrap.appendChild(status);
        var button = el("button", "offline-refresh", "Refresh");
        button.type = "button";
        button.addEventListener("click", function () {
          window.location.reload();
        });
        wrap.appendChild(button);
      }
    }

    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return wrap;
  }

  function renderItem(item) {
    var li = el("li", "offline-item");
    li.appendChild(
      el(
        "span",
        "offline-kind",
        KIND_LABELS[item.contentType] || item.contentType,
      ),
    );
    li.appendChild(
      el("span", "offline-item-name", item.objectName || item.objectId),
    );
    if (item.startTime) {
      var time = item.startTime + (item.endTime ? "–" + item.endTime : "");
      li.appendChild(el("span", "offline-time", time));
    }
    return li;
  }

  function renderTrip(entry) {
    var trip = entry.trip;
    var root = document.getElementById("offline-root");
    root.innerHTML = "";

    var article = el("article", "offline-card");
    article.appendChild(buildStalenessBanner(entry.fetchedAt));

    var header = el("div", "offline-header");
    var titleWrap = el("div");
    titleWrap.appendChild(el("h1", null, trip.name));
    var meta =
      formatRange(trip.startDate, trip.endDate) +
      (trip.dayCount ? " · " + trip.dayCount + " days" : "");
    titleWrap.appendChild(el("p", "offline-meta", meta));
    header.appendChild(titleWrap);
    var openLink = el("a", "offline-pill", "Open online ↗");
    openLink.href = window.location.pathname;
    header.appendChild(openLink);
    article.appendChild(header);

    if (trip.description) {
      article.appendChild(el("p", "offline-description", trip.description));
    }
    article.appendChild(buildRefreshAction());

    var daysSection = el("div", "offline-section");
    if (trip.days && trip.days.length > 0) {
      trip.days.forEach(function (day) {
        var section = el("section", "offline-day");
        var heading =
          "Day " +
          day.index +
          (day.date ? " · " + day.date : "") +
          (day.name ? " · " + day.name : "");
        section.appendChild(el("h2", null, heading));
        if (day.description) {
          section.appendChild(el("p", "offline-meta", day.description));
        }
        if (day.items && day.items.length > 0) {
          var list = el("ul", "offline-list");
          day.items.forEach(function (item) {
            list.appendChild(renderItem(item));
          });
          section.appendChild(list);
        } else {
          section.appendChild(
            el("p", "offline-meta", "Nothing planned for this day."),
          );
        }
        daysSection.appendChild(section);
      });
    } else {
      daysSection.appendChild(el("p", "offline-meta", "No days planned yet."));
    }
    article.appendChild(daysSection);

    if (trip.notes && trip.notes.length > 0) {
      var notes = el("section", "offline-section");
      notes.appendChild(el("h2", null, "Notes"));
      var noteList = el("ul", "offline-list");
      trip.notes.forEach(function (note) {
        var li = el("li", "offline-block");
        li.appendChild(el("h3", null, note.name));
        if (note.date) li.appendChild(el("p", "offline-time", note.date));
        if (note.content) {
          li.appendChild(el("p", "offline-description", note.content));
        }
        noteList.appendChild(li);
      });
      notes.appendChild(noteList);
      article.appendChild(notes);
    }

    if (trip.checklists && trip.checklists.length > 0) {
      var checklists = el("section", "offline-section");
      checklists.appendChild(el("h2", null, "Checklists"));
      trip.checklists.forEach(function (checklist) {
        var box = el("div", "offline-block");
        var items = checklist.items || [];
        var checked = items.filter(function (item) {
          return item.isChecked;
        }).length;
        var heading = el("h3", "offline-checklist-heading");
        heading.appendChild(el("span", null, checklist.name));
        heading.appendChild(
          el("span", "offline-time", checked + "/" + items.length),
        );
        box.appendChild(heading);
        var list = el("ul", "offline-list");
        items.forEach(function (item) {
          var li = el("li", "offline-check");
          li.appendChild(
            el("span", "offline-check-mark", item.isChecked ? "✓" : "☐"),
          );
          var label = el(
            "span",
            item.isChecked ? "offline-done" : null,
            item.name,
          );
          li.appendChild(label);
          list.appendChild(li);
        });
        box.appendChild(list);
        checklists.appendChild(box);
      });
      article.appendChild(checklists);
    }

    if (trip.lodging && trip.lodging.length > 0) {
      var lodging = el("section", "offline-section");
      lodging.appendChild(el("h2", null, "Lodging"));
      var lodgingList = el("ul", "offline-list");
      trip.lodging.forEach(function (stay) {
        var li = el("li", "offline-block");
        li.appendChild(el("h3", null, stay.name));
        if (stay.location) {
          li.appendChild(el("p", "offline-meta", stay.location));
        }
        var windowText = formatWindow(stay.checkIn, stay.checkOut);
        if (windowText) li.appendChild(el("p", "offline-time", windowText));
        if (stay.description) {
          li.appendChild(el("p", "offline-description", stay.description));
        }
        lodgingList.appendChild(li);
      });
      lodging.appendChild(lodgingList);
      article.appendChild(lodging);
    }

    if (trip.transport && trip.transport.length > 0) {
      var transport = el("section", "offline-section");
      transport.appendChild(el("h2", null, "Transport"));
      var transportList = el("ul", "offline-list");
      trip.transport.forEach(function (ride) {
        var li = el("li", "offline-block");
        var heading = el("h3", "offline-transport-heading");
        if (ride.type) {
          heading.appendChild(el("span", "offline-kind", ride.type));
        }
        heading.appendChild(el("span", null, ride.name));
        li.appendChild(heading);
        if (ride.fromLocation || ride.toLocation) {
          li.appendChild(
            el(
              "p",
              "offline-meta",
              [ride.fromLocation, ride.toLocation].filter(Boolean).join(" → "),
            ),
          );
        }
        if (ride.flightNumber) {
          li.appendChild(
            el("p", "offline-time", "Flight " + ride.flightNumber),
          );
        }
        var rideWindow = formatWindow(ride.date, ride.endDate);
        if (rideWindow) li.appendChild(el("p", "offline-time", rideWindow));
        if (ride.description) {
          li.appendChild(el("p", "offline-description", ride.description));
        }
        transportList.appendChild(li);
      });
      transport.appendChild(transportList);
      article.appendChild(transport);
    }

    root.appendChild(article);
  }

  function renderCachedList(entries) {
    var root = document.getElementById("offline-root");
    root.innerHTML = "";
    var card = el("article", "offline-card");
    card.appendChild(el("h1", null, "Saved trips"));
    card.appendChild(
      el(
        "p",
        "offline-meta",
        "Trips you opened while online are available here offline.",
      ),
    );
    card.appendChild(buildRefreshAction());
    if (entries.length === 0) {
      card.appendChild(
        el(
          "p",
          "offline-meta",
          "No trips are saved for offline reading yet. Open a trip while online once to cache it.",
        ),
      );
    } else {
      var list = el("ul", "offline-list");
      entries.forEach(function (entry) {
        var li = el("li", "offline-block");
        var link = el("a", "offline-trip-link", entry.trip.name);
        link.href = "/trips/" + encodeURIComponent(entry.slug);
        li.appendChild(link);
        li.appendChild(
          el("p", "offline-time", "Fetched at " + entry.fetchedAt),
        );
        list.appendChild(li);
      });
      card.appendChild(list);
    }
    root.appendChild(card);
  }

  function renderMessage(title, message) {
    var root = document.getElementById("offline-root");
    root.innerHTML = "";
    var card = el("article", "offline-card");
    card.appendChild(el("h1", null, title));
    card.appendChild(el("p", "offline-meta", message));
    card.appendChild(buildRefreshAction());
    var back = el("a", "offline-pill", "Saved trips");
    back.href = "/travel";
    card.appendChild(back);
    root.appendChild(card);
  }

  function renderError(error) {
    renderMessage(
      "Offline",
      "Saved trips could not be read in this browser (" +
        (error && error.message ? error.message : "unknown error") +
        ").",
    );
  }

  function route() {
    var pathname = window.location.pathname.replace(/\/+$/, "") || "/";

    if (pathname === "/travel") {
      return listCachedTrips().then(renderCachedList).catch(renderError);
    }

    if (pathname.indexOf("/trips/") === 0) {
      var slug = decodeURIComponent(pathname.slice("/trips/".length));
      return getCachedTrip(slug)
        .then(function (entry) {
          if (!entry) {
            renderMessage(
              "Trip not saved offline",
              "This trip isn't saved for offline reading. Open it while online once to cache it.",
            );
            return;
          }
          renderTrip(entry);
        })
        .catch(renderError);
    }

    return listCachedTrips().then(renderCachedList).catch(renderError);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", route);
  } else {
    route();
  }
})();
