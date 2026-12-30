(function () {
  "use strict";

  var DELIVERY_DATE = "Delivery date";
  var DELIVERY_SLOT = "Delivery time";
  var SCHEDULE_ID = "FreshSlot schedule";
  var FULFILLMENT_KEY = "Delivery method";

  var MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  var WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MODE_KEYS = ["delivery", "pickup", "shipping"];
  var MODE_LABELS = {
    delivery: "Local delivery",
    pickup: "Store pickup",
    shipping: "Shipping",
  };
  var REFRESH_INTERVAL_MS = 60000;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setHiddenInput(form, name, value) {
    var existing = form.querySelector('input[name="' + name + '"]');
    if (existing) {
      existing.value = value;
      return;
    }
    var input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    input.setAttribute("data-freshslot", "true");
    form.appendChild(input);
  }

  function findProductForm() {
    return (
      document.querySelector('form[action*="/cart/add"]') ||
      document.querySelector("product-form form") ||
      document.querySelector("form.shopify-product-form")
    );
  }

  function normalizeData(data) {
    var source = data || {};
    var type = source.fulfillmentType;
    return {
      days: Array.isArray(source.days) ? source.days : [],
      scheduleId: source.scheduleId || null,
      fulfillmentType:
        type === "pickup" ? "pickup" : type === "shipping" ? "shipping" : "delivery",
      locationLabel: source.locationLabel || "",
      today: source.today || "",
      earliestDate: source.earliestDate || null,
      todayCutoffAt: source.todayCutoffAt || null,
      paused: Boolean(source.paused),
      pauseMessage: source.pauseMessage || "",
      pausedUntil: source.pausedUntil || "",
      disabled: Boolean(source.disabled),
      postalCodeRequired: Boolean(source.postalCodeRequired),
      postalCodeBlocked: Boolean(source.postalCodeBlocked),
      postalCodeMessage: source.postalCodeMessage || "",
    };
  }

  function emptyData() {
    return normalizeData({});
  }

  function firstAvailableSlot(day) {
    if (!day || !Array.isArray(day.slots)) return "";
    var available = day.slots.find(function (slot) {
      return slot.available !== false;
    });
    return available ? available.value : "";
  }

  function modeFromData(data, fallback) {
    if (data && data.fulfillmentType) return data.fulfillmentType;
    return fallback || "delivery";
  }

  function formatModeLabel(mode, data) {
    if (MODE_LABELS[mode]) return MODE_LABELS[mode];
    return MODE_LABELS[modeFromData(data)];
  }

  function countdownText(iso, nowMs) {
    var target = Date.parse(iso);
    if (!isFinite(target)) return "";
    var diff = target - nowMs;
    if (diff <= 0) return "";
    var totalMinutes = Math.floor(diff / 60000);
    var hours = Math.floor(totalMinutes / 60);
    var minutes = totalMinutes % 60;
    if (hours > 0) {
      return hours + "h" + (minutes > 0 ? " " + minutes + "m" : "");
    }
    if (minutes > 0) return minutes + "m";
    return "under 1m";
  }

  function initWidget(root) {
    var proxyPath = root.dataset.proxyPath || "/apps/freshslot/slots";
    var productId = root.dataset.productId || "";
    var showTimes = root.dataset.showTimes !== "false";
    var forcedMode = root.dataset.fulfillmentMode || "auto";
    var allowModeSwitch = root.dataset.allowModeSwitch !== "false";
    var layout = root.dataset.layout === "calendar" ? "calendar" : "buttons";
    var showCapacity = root.dataset.showCapacity !== "false";
    var showCountdown = root.dataset.showCountdown !== "false";
    var showNextAvailable = root.dataset.showNextAvailable !== "false";
    var body = root.querySelector(".freshslot-widget__body");
    var postalInputId = (root.id || "freshslot") + "-postal";

    if (!body) return;

    var state = {
      modes: [],
      activeMode: "",
      selectedDate: "",
      selectedSlot: "",
      postcode: "",
      notice: "",
      lastLoadedAt: 0,
      refreshing: false,
    };

    function buildUrl(mode, postcode) {
      var params = [];
      if (productId) {
        params.push("product_id=" + encodeURIComponent(productId));
      }
      if (mode && mode !== "auto") {
        params.push("mode=" + encodeURIComponent(mode));
      }
      if (postcode) {
        params.push("postcode=" + encodeURIComponent(postcode));
      }
      return proxyPath + (params.length ? "?" + params.join("&") : "");
    }

    function fetchMode(mode, postcode) {
      return fetch(buildUrl(mode, postcode), { credentials: "same-origin" })
        .then(function (res) {
          if (!res.ok) throw new Error("Failed to load slots");
          return res.json();
        })
        .then(normalizeData);
    }

    function activeModeEntry() {
      return (
        state.modes.find(function (mode) {
          return mode.key === state.activeMode;
        }) || state.modes[0]
      );
    }

    function pickSelection(data, preferDate, preferSlot, markNotice) {
      if (!data || !data.days || data.days.length === 0) {
        state.selectedDate = "";
        state.selectedSlot = "";
        return;
      }
      var day = preferDate
        ? data.days.find(function (d) {
            return d.date === preferDate;
          })
        : null;
      if (!day) {
        day = data.days[0];
        if (preferDate && markNotice) {
          state.notice =
            "Your previous date is no longer available — we picked the next open date.";
        }
      }
      var slot = preferSlot || firstAvailableSlot(day);
      if (
        preferSlot &&
        !day.slots.some(function (s) {
          return s.value === preferSlot && s.available !== false;
        })
      ) {
        slot = firstAvailableSlot(day);
        if (markNotice && state.selectedDate === day.date) {
          state.notice =
            "Your previous time slot is no longer available — we picked the next open time.";
        }
      }
      state.selectedDate = day.date;
      state.selectedSlot = slot;
    }

    function applyLoadedModes(entries, activeKey) {
      state.modes = entries;
      state.activeMode = activeKey;
      var active = activeModeEntry();
      if (!active || active.data.disabled) {
        root.style.display = "none";
        root.classList.remove("freshslot-widget--pending");
        return;
      }
      pickSelection(active.data, "", "", false);
      state.lastLoadedAt = Date.now();
      finish();
    }

    function finish() {
      renderWidget(root, body, state, {
        showTimes: showTimes,
        layout: layout,
        showCapacity: showCapacity,
        showCountdown: showCountdown,
        showNextAvailable: showNextAvailable,
        rootId: postalInputId,
        fetchMode: fetchMode,
        handlers: handlers,
      });
      root.classList.remove("freshslot-widget--pending");
      var active = activeModeEntry();
      var hasContent =
        state.modes.some(function (mode) {
          return mode.data.days && mode.data.days.length > 0;
        }) ||
        Boolean(active && (active.data.paused || active.data.postalCodeRequired));
      if (hasContent) {
        root.classList.add("freshslot-widget--ready");
        root.classList.remove("freshslot-widget--empty-state");
      } else {
        root.classList.add("freshslot-widget--empty-state");
        root.classList.remove("freshslot-widget--ready");
      }
    }

    var handlers = {
      switchMode: function (nextKey) {
        var next = state.modes.find(function (mode) {
          return mode.key === nextKey;
        });
        if (!next) return;
        state.activeMode = nextKey;
        state.notice = "";
        var needsFetch =
          state.postcode && next.postcode !== state.postcode;
        if (needsFetch) {
          fetchMode(next.key, state.postcode)
            .then(function (data) {
              next.data = data;
              next.postcode = state.postcode;
              pickSelection(data, "", "", false);
              state.lastLoadedAt = Date.now();
              finish();
            })
            .catch(function () {
              finish();
            });
          return;
        }
        pickSelection(next.data, "", "", false);
        finish();
      },
      submitPostal: function (rawCode) {
        var code = String(rawCode || "").trim();
        if (!code) {
          state.notice = "Enter a postal code to check availability.";
          finish();
          return;
        }
        var active = activeModeEntry();
        if (!active) return;
        state.postcode = code;
        state.notice = "";
        fetchMode(active.key, code)
          .then(function (data) {
            active.data = data;
            active.postcode = code;
            pickSelection(data, "", "", false);
            state.lastLoadedAt = Date.now();
            finish();
          })
          .catch(function () {
            state.notice = "Could not check that postal code. Please try again.";
            finish();
          });
      },
      changePostal: function () {
        var active = activeModeEntry();
        if (!active) return;
        state.postcode = "";
        state.notice = "";
        active.postcode = "";
        fetchMode(active.key, "")
          .then(function (data) {
            active.data = data;
            pickSelection(data, "", "", false);
            state.lastLoadedAt = Date.now();
            finish();
          })
          .catch(function () {
            finish();
          });
      },
      selectDate: function (dateValue) {
        state.selectedDate = dateValue || state.selectedDate;
        var active = activeModeEntry();
        var days = active ? active.data.days : [];
        var day = days.find(function (d) {
          return d.date === state.selectedDate;
        });
        state.selectedSlot = firstAvailableSlot(day);
        state.notice = "";
        finish();
      },
      selectSlot: function (slotValue) {
        state.selectedSlot = slotValue || state.selectedSlot;
        state.notice = "";
        finish();
      },
    };

    function refreshActive(showNotice) {
      if (state.refreshing || document.hidden) return;
      var active = activeModeEntry();
      if (!active || active.data.paused || active.data.disabled) return;
      if (active.data.postalCodeRequired && !active.data.days.length) return;
      state.refreshing = true;
      var previousDate = state.selectedDate;
      var previousSlot = state.selectedSlot;
      var postcode = active.postcode || "";
      fetchMode(active.key, postcode)
        .then(function (data) {
          if (data.disabled) {
            root.style.display = "none";
            return;
          }
          active.data = data;
          active.postcode = postcode;
          if (!data.paused && !(data.postalCodeRequired && !postcode)) {
            pickSelection(data, previousDate, previousSlot, showNotice);
          }
          state.lastLoadedAt = Date.now();
          finish();
        })
        .catch(function () {
          // Keep the current selection if a background refresh fails.
        })
        .then(function () {
          state.refreshing = false;
        });
    }

    function loadInitial() {
      if (forcedMode === "auto" && allowModeSwitch) {
        Promise.all([
          fetchMode("delivery", "").catch(function () {
            return emptyData();
          }),
          fetchMode("pickup", "").catch(function () {
            return emptyData();
          }),
          fetchMode("shipping", "").catch(function () {
            return emptyData();
          }),
        ]).then(function (results) {
          var all = results.map(function (data, index) {
            return { key: MODE_KEYS[index], data: data, postcode: "" };
          });
          if (all.every(function (entry) { return entry.data.disabled; })) {
            root.style.display = "none";
            root.classList.remove("freshslot-widget--pending");
            return;
          }
          var modes = all.filter(function (entry) {
            var data = entry.data;
            return (
              !data.disabled &&
              (data.days.length > 0 ||
                data.paused ||
                data.postalCodeRequired)
            );
          });
          if (modes.length === 0) {
            var fallback =
              all.find(function (entry) {
                return !entry.data.disabled && entry.data.scheduleId;
              }) || all.find(function (entry) { return !entry.data.disabled; }) || all[0];
            modes = [fallback];
          }
          applyLoadedModes(modes, modes[0].key);
        });
        return;
      }

      var requestedMode =
        forcedMode === "delivery" ||
        forcedMode === "pickup" ||
        forcedMode === "shipping"
          ? forcedMode
          : "auto";
      fetchMode(requestedMode, "")
        .catch(function () {
          return emptyData();
        })
        .then(function (data) {
          if (data.disabled) {
            root.style.display = "none";
            root.classList.remove("freshslot-widget--pending");
            return;
          }
          var key = requestedMode === "auto" ? modeFromData(data) : requestedMode;
          applyLoadedModes([{ key: key, data: data, postcode: "" }], key);
        });
    }

    root._freshslotRefresh = function () {
      refreshActive(false);
    };
    if (!root._freshslotInterval) {
      root._freshslotInterval = window.setInterval(function () {
        if (!document.hidden && root.style.display !== "none") {
          refreshActive(false);
        }
      }, REFRESH_INTERVAL_MS);
    }
    if (!root._freshslotVisibilityBound) {
      root._freshslotVisibilityBound = true;
      document.addEventListener("visibilitychange", function () {
        if (
          !document.hidden &&
          root.style.display !== "none" &&
          Date.now() - state.lastLoadedAt > REFRESH_INTERVAL_MS
        ) {
          refreshActive(false);
        }
      });
    }

    loadInitial();
  }

  function renderCalendar(days, selectedDate, showCapacity) {
    var byMonth = {};
    days.forEach(function (day) {
      var key = day.date.slice(0, 7);
      if (!byMonth[key]) byMonth[key] = [];
      byMonth[key].push(day);
    });

    return Object.keys(byMonth)
      .sort()
      .map(function (monthKey) {
        var parts = monthKey.split("-");
        var year = Number(parts[0]);
        var month = Number(parts[1]);
        var firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
        var daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        var dayMap = {};
        byMonth[monthKey].forEach(function (day) {
          dayMap[Number(day.date.slice(8, 10))] = day;
        });

        var cells = "";
        for (var empty = 0; empty < firstDow; empty++) {
          cells += '<span class="freshslot-widget__cal-empty"></span>';
        }
        for (var dateNum = 1; dateNum <= daysInMonth; dateNum++) {
          var entry = dayMap[dateNum];
          if (entry) {
            var selected = entry.date === selectedDate;
            cells +=
              '<button type="button" class="freshslot-widget__cal-day' +
              (selected ? " freshslot-widget__cal-day--selected" : "") +
              '" data-date="' +
              escapeHtml(entry.date) +
              '"><span class="freshslot-widget__cal-num">' +
              dateNum +
              "</span>" +
              (showCapacity
                ? '<span class="freshslot-widget__cal-spots">' +
                  escapeHtml(String(entry.remainingCapacity)) +
                  " left</span>"
                : "") +
              "</button>";
          } else {
            cells +=
              '<span class="freshslot-widget__cal-day freshslot-widget__cal-day--disabled">' +
              dateNum +
              "</span>";
          }
        }

        var weekdays = WEEKDAY_SHORT.map(function (label) {
          return (
            '<span class="freshslot-widget__cal-weekday">' +
            label.slice(0, 1) +
            "</span>"
          );
        }).join("");

        return (
          '<div class="freshslot-widget__cal-month">' +
          '<p class="freshslot-widget__cal-month-label">' +
          MONTH_NAMES[month - 1] +
          " " +
          year +
          "</p>" +
          '<div class="freshslot-widget__cal-weekdays">' +
          weekdays +
          "</div>" +
          '<div class="freshslot-widget__cal-grid">' +
          cells +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function renderWidget(root, body, state, options) {
    if (root._freshslotCountdown) {
      window.clearInterval(root._freshslotCountdown);
      root._freshslotCountdown = null;
    }

    var active = state.modes.find(function (mode) {
      return mode.key === state.activeMode;
    }) || state.modes[0];
    var data = active ? active.data : emptyData();
    var modeKey = active ? active.key : "delivery";
    var isPickup = modeKey === "pickup" || data.fulfillmentType === "pickup";
    var isShipping =
      modeKey === "shipping" || data.fulfillmentType === "shipping";
    var modeLabel = formatModeLabel(modeKey, data);
    var modeWord = isPickup ? "pickup" : isShipping ? "shipping" : "delivery";
    var methodValue = MODE_LABELS[modeKey] || MODE_LABELS[modeFromData(data)];

    if (data.disabled) {
      root.style.display = "none";
      return;
    }

    function findDay() {
      return (
        data.days.find(function (d) {
          return d.date === state.selectedDate;
        }) || data.days[0]
      );
    }

    function syncSelection() {
      var day = findDay();
      var dateValue = day ? day.date : "";
      var slotValue = options.showTimes && day ? state.selectedSlot : "";
      var form = findProductForm();

      if (form) {
        setHiddenInput(form, "properties[" + DELIVERY_DATE + "]", dateValue);
        setHiddenInput(form, "properties[" + DELIVERY_SLOT + "]", slotValue);
        setHiddenInput(
          form,
          "properties[" + SCHEDULE_ID + "]",
          data.scheduleId || "",
        );
        setHiddenInput(form, "properties[" + FULFILLMENT_KEY + "]", methodValue);
        return;
      }

      // Cart pages have no product form: sync cart attributes instead so the
      // order webhook still captures the delivery details.
      if (!dateValue || !data.scheduleId) return;
      var payload = {
        "Delivery date": dateValue,
        "Delivery time": slotValue || "",
        "FreshSlot schedule": data.scheduleId,
        "Delivery method": methodValue,
      };
      var serialized = JSON.stringify(payload);
      if (root._freshslotCartPayload === serialized) return;
      root._freshslotCartPayload = serialized;
      fetch("/cart/update.js", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ attributes: payload }),
      }).catch(function () {
        // Cart attribute sync is best-effort.
      });
    }

    root._freshslotSync = syncSelection;
    root._freshslotRender = function () {
      renderWidget(root, body, state, options);
    };

    function render() {
      root._freshslotSync = syncSelection;

      if (data.paused) {
        var pausedTitle =
          data.pauseMessage ||
          "We're taking a short break and not accepting new orders right now.";
        body.innerHTML =
          '<div class="freshslot-widget__paused">' +
          '<p class="freshslot-widget__paused-title">' +
          escapeHtml(pausedTitle) +
          "</p>" +
          (data.pausedUntil
            ? '<p class="freshslot-widget__paused-date">Orders resume ' +
              escapeHtml(data.pausedUntil) +
              ".</p>"
            : "") +
          "</div>";
        syncSelection();
        return;
      }

      var postalPromptHtml = "";
      var postalAppliedHtml = "";
      if (data.postalCodeRequired) {
        if (data.postalCodeBlocked || data.days.length === 0) {
          postalPromptHtml =
            '<form class="freshslot-widget__postal" data-postal-form novalidate>' +
            '<p class="freshslot-widget__section-label">Delivery area</p>' +
            '<div class="freshslot-widget__postal-row">' +
            '<label class="freshslot-widget__sr-only" for="' +
            escapeHtml(options.rootId) +
            '">Postal code</label>' +
            '<input id="' +
            escapeHtml(options.rootId) +
            '" class="freshslot-widget__postal-input" type="text" name="postal_code" autocomplete="postal-code" placeholder="Enter your postal code" value="' +
            escapeHtml(state.postcode) +
            '" />' +
            '<button type="submit" class="freshslot-widget__postal-btn">Check</button>' +
            "</div>" +
            (data.postalCodeMessage
              ? '<p class="freshslot-widget__postal-msg' +
                (data.postalCodeBlocked
                  ? " freshslot-widget__postal-msg--error"
                  : "") +
                '">' +
                escapeHtml(data.postalCodeMessage) +
                "</p>"
              : "") +
            "</form>";
        } else {
          postalAppliedHtml =
            '<p class="freshslot-widget__postal-applied">' +
            modeLabel +
            " available for <strong>" +
            escapeHtml(state.postcode) +
            '</strong> <button type="button" class="freshslot-widget__postal-change" data-postal-change>Change</button></p>';
        }
      }

      if (postalPromptHtml) {
        body.innerHTML = postalPromptHtml + buildNotice(state.notice);
        bindEvents();
        syncSelection();
        return;
      }

      if (!data.days || data.days.length === 0) {
        body.innerHTML =
          buildNotice(state.notice) +
          postalAppliedHtml +
          '<p class="freshslot-widget__empty">No ' +
          modeWord +
          " slots available right now. Check back soon.</p>";
        bindEvents();
        syncSelection();
        return;
      }

      var day = findDay();
      if (day) state.selectedDate = day.date;
      if (!state.selectedSlot && day) {
        state.selectedSlot = firstAvailableSlot(day);
      }
      if (
        options.showTimes &&
        day &&
        state.selectedSlot &&
        !day.slots.some(function (slot) {
          return slot.value === state.selectedSlot && slot.available !== false;
        })
      ) {
        state.selectedSlot = firstAvailableSlot(day);
      }

      var modesHtml = "";
      if (state.modes.length > 1) {
        modesHtml =
          '<div class="freshslot-widget__modes" role="tablist" aria-label="Fulfillment method">' +
          state.modes
            .map(function (mode) {
              var selected = mode.key === state.activeMode;
              var label = formatModeLabel(mode.key, mode.data);
              return (
                '<button type="button" role="tab" aria-selected="' +
                (selected ? "true" : "false") +
                '" class="freshslot-widget__mode-btn' +
                (selected ? " freshslot-widget__mode-btn--selected" : "") +
                '" data-mode="' +
                escapeHtml(mode.key) +
                '">' +
                escapeHtml(label) +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      }

      var countdownHtml = "";
      if (options.showCountdown && data.todayCutoffAt) {
        var countdown = countdownText(data.todayCutoffAt, Date.now());
        if (countdown) {
          countdownHtml =
            '<p class="freshslot-widget__countdown" data-countdown data-cutoff="' +
            escapeHtml(data.todayCutoffAt) +
            '">Order within <strong data-countdown-value>' +
            escapeHtml(countdown) +
            "</strong> for today's " +
            modeWord +
            "</p>";
        }
      }

      var nextAvailableHtml = "";
      if (options.showNextAvailable && data.days.length > 0) {
        var firstDay =
          (data.earliestDate &&
            data.days.find(function (d) {
              return d.date === data.earliestDate;
            })) ||
          data.days[0];
        if (firstDay && firstDay.label) {
          nextAvailableHtml =
            '<p class="freshslot-widget__next">Next available: <strong>' +
            escapeHtml(firstDay.label) +
            "</strong></p>";
        }
      }

      var datesHtml = "";
      if (options.layout === "calendar") {
        datesHtml = renderCalendar(
          data.days,
          state.selectedDate,
          options.showCapacity,
        );
      } else {
        datesHtml =
          '<div class="freshslot-widget__dates">' +
          data.days
            .map(function (d) {
              var cls =
                "freshslot-widget__date-btn" +
                (d.date === state.selectedDate
                  ? " freshslot-widget__date-btn--selected"
                  : "");
              return (
                '<button type="button" class="' +
                cls +
                '" data-date="' +
                escapeHtml(d.date) +
                '">' +
                escapeHtml(d.label) +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      }

      var slotsHtml = "";
      if (options.showTimes && day && day.slots.length) {
        slotsHtml =
          '<p class="freshslot-widget__section-label">Time</p>' +
          '<div class="freshslot-widget__slots">' +
          day.slots
            .map(function (slot) {
              var unavailable = slot.available === false;
              var cls =
                "freshslot-widget__slot-btn" +
                (slot.value === state.selectedSlot
                  ? " freshslot-widget__slot-btn--selected"
                  : "") +
                (unavailable ? " freshslot-widget__slot-btn--disabled" : "");
              return (
                '<button type="button" class="' +
                cls +
                '" data-slot="' +
                escapeHtml(slot.value) +
                '"' +
                (unavailable ? " disabled" : "") +
                ">" +
                escapeHtml(slot.label) +
                "</button>"
              );
            })
            .join("") +
          "</div>";
      }

      var capacityHtml = "";
      if (options.showCapacity && day) {
        var spots =
          escapeHtml(String(day.remainingCapacity)) +
          " " +
          (isPickup ? "pickup" : isShipping ? "shipping" : "delivery") +
          " spot" +
          (day.remainingCapacity === 1 ? "" : "s") +
          " left";
        var note = day.note ? " · " + escapeHtml(day.note) : "";
        capacityHtml =
          '<p class="freshslot-widget__capacity">' +
          spots +
          note +
          (data.locationLabel
            ? " · " + escapeHtml(data.locationLabel)
            : "") +
          "</p>";
      }

      body.innerHTML =
        modesHtml +
        buildNotice(state.notice) +
        postalAppliedHtml +
        countdownHtml +
        nextAvailableHtml +
        '<p class="freshslot-widget__section-label">Date</p>' +
        datesHtml +
        slotsHtml +
        capacityHtml;

      bindEvents();
      startCountdown();
      syncSelection();
    }

    function buildNotice(notice) {
      if (!notice) return "";
      return (
        '<p class="freshslot-widget__notice" role="status">' +
        escapeHtml(notice) +
        "</p>"
      );
    }

    function bindEvents() {
      body.querySelectorAll("[data-mode]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          options.handlers.switchMode(btn.getAttribute("data-mode"));
        });
      });

      body.querySelectorAll("[data-date]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          options.handlers.selectDate(btn.getAttribute("data-date"));
        });
      });

      body.querySelectorAll("[data-slot]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          options.handlers.selectSlot(btn.getAttribute("data-slot"));
        });
      });

      var postalForm = body.querySelector("[data-postal-form]");
      if (postalForm) {
        postalForm.addEventListener("submit", function (event) {
          event.preventDefault();
          var input = postalForm.querySelector('input[name="postal_code"]');
          options.handlers.submitPostal(input ? input.value : "");
        });
      }

      var postalChange = body.querySelector("[data-postal-change]");
      if (postalChange) {
        postalChange.addEventListener("click", function () {
          options.handlers.changePostal();
        });
      }
    }

    function startCountdown() {
      var el = body.querySelector("[data-countdown]");
      if (!el) return;
      var valueEl = el.querySelector("[data-countdown-value]");
      var cutoff = el.getAttribute("data-cutoff");
      if (!cutoff || !valueEl) return;
      var expired = false;
      root._freshslotCountdown = window.setInterval(function () {
        var next = countdownText(cutoff, Date.now());
        if (!next) {
          if (!expired) {
            expired = true;
            el.style.display = "none";
            if (typeof root._freshslotRefresh === "function") {
              root._freshslotRefresh();
            }
          }
          window.clearInterval(root._freshslotCountdown);
          root._freshslotCountdown = null;
          return;
        }
        valueEl.textContent = next;
      }, 30000);
    }

    render();
  }

  function boot() {
    document.querySelectorAll(".freshslot-widget").forEach(function (root) {
      if (!root._freshslotBooted) {
        root._freshslotBooted = true;
        initWidget(root);
      }
    });
  }

  // Re-apply hidden inputs if the theme re-renders the product form (variant
  // change, quick add, etc.).
  document.addEventListener("change", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (!target.closest('form[action*="/cart/add"]')) return;
    window.setTimeout(function () {
      document.querySelectorAll(".freshslot-widget").forEach(function (root) {
        if (typeof root._freshslotSync === "function") root._freshslotSync();
      });
    }, 80);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
