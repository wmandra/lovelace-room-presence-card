// room-presence-card
// Shows who is in each room: one row (list) or image tile (grid) per room,
// using the room's Home Assistant area for its name and picture.
//
//   type: custom:room-presence-card
//   title: Rooms                         # optional heading
//
// With no `rooms`, the card lists every room of the UniFi Room Presence
// integration: its People sensors (one per room) give the room, its area (name and
// picture) and who is in it. Nothing else needs configuring. To choose or
// order the rooms yourself, list them:
//
//   rooms:                               # optional; default: every room the integration has
//     - entity: sensor.room_presence_kitchen_people   # a People sensor, or a binary_sensor (on = occupied)
//       name: Kitchen                    # optional; default: the area's name
//       image: /local/kitchen.jpg        # optional; default: the area's picture
//       icon: mdi:stove                  # optional; used when there is no picture
//       area: kitchen                    # optional area id or name; default: the entity's area
//       tap_action: {...}                # optional per-room action
//   layout: list                         # list | grid
//   columns: null                        # grid: fixed column count (default: fit the width)
//   only_occupied: false                 # show only occupied rooms
//   floor: null                          # only rooms on these floors (id or name, or a list)
//   sort: config                         # config | occupied_first | name
//   image: area                          # area | none
//   members:                             # who is in the room
//     display: avatar                    # avatar | name | icon | avatar_name
//     attribute: family_members          # "bill, chris" | "empty" | "unknown", or a list; a People sensor's `people` is used automatically
//     unknown_label: Guest               # shown when the room is on but nobody is placed
//     guest_label: Guest                 # shown for one guest device placed in the room
//     guest_label_plural: Guests         # shown for more than one (default: guest_label + "s")
//   people:                              # optional: map a member name to a person entity
//     - name: bill
//       entity: person.bill_mandra
//       room: sensor.room_presence_bill  # optional: enables per-person "since"
//   display_guests: true                 # show guest devices placed in a room (People sensor `guests`: their entity ids)
//   show_since: true
//   since: room                          # room | member | none
//   height: 344                          # fixed card height (px or a CSS length); the list scrolls inside, at every width
//   scroll: auto                         # auto | always | never (see below)
//   scroll_breakpoint: 768               # px; with auto, the list scrolls at this width and above
//   empty_text: No rooms occupied        # "" hides the card when nothing is shown
//   tap_action: { action: more-info }    # also hold_action, double_tap_action
//   colors:                              # CSS colors, or bare theme names (red, primary)
//     occupied: ...
//     empty: ...
//     name: ...
//     secondary: ...
//
// A member given as a person entity id (as a People sensor lists them) is used as is.
// Any other member name is matched to a person entity automatically (entity id or
// first name equal to the member name); use `people` to be explicit.

const DEFAULTS = {
  title: undefined,
  rooms: null,
  layout: "list",
  columns: null,
  only_occupied: false,
  floor: null,
  sort: "config",
  image: "area",
  display_guests: true,
  show_since: true,
  since: "room",
  empty_text: "No rooms occupied",
  scroll: "auto",
  scroll_breakpoint: 768,
  people: [],
  tap_action: { action: "more-info" },
  hold_action: { action: "none" },
  double_tap_action: { action: "none" },
};

const DEFAULT_COLORS = {
  occupied: "var(--state-active-color, var(--success-color))",
  empty: "var(--disabled-text-color)",
  name: "var(--primary-text-color)",
  secondary: "var(--secondary-text-color)",
};

// 'height' is a number (px) or a CSS length such as "30vh" or "calc(100dvh - 105px)".
// Returns the CSS value, or null when the option is not set.
function presenceHeight(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number" && value > 0) return `${value}px`;
  if (typeof value === "string") {
    const v = value.trim();
    if (/^\d*\.?\d+$/.test(v) && Number(v) > 0) return `${v}px`;
    if (/^\d*\.?\d+(px|rem|em|%|vh|vw|dvh|svh|lvh|vmin|vmax)$/.test(v) && parseFloat(v) > 0) return v;
    if (/^calc\(.+\)$/.test(v)) return v;
  }
  throw new Error("room-presence-card: 'height' must be a number of pixels or a CSS length such as 344, \"30vh\" or \"calc(100dvh - 105px)\".");
}

class RoomPresenceCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = undefined;
    this._hass = undefined;
    this._snapshot = [];
    this._rows = new Map();
    this._visible = 0;
  }

  setConfig(config) {
    if (!config) throw new Error("room-presence-card: missing configuration.");
    if (config.rooms !== undefined && config.rooms !== null) {
      if (!Array.isArray(config.rooms) || config.rooms.length === 0) {
        throw new Error("room-presence-card: 'rooms' must list at least one room, or be left out to list every room.");
      }
      config.rooms.forEach((r, i) => {
        if (!r || typeof r.entity !== "string" || !r.entity) {
          throw new Error(`room-presence-card: rooms[${i}] needs an 'entity'.`);
        }
      });
    }
    const check = (value, allowed, name) => {
      if (value !== undefined && value !== null && !allowed.includes(value)) {
        throw new Error(`room-presence-card: '${name}' must be one of ${allowed.join(", ")}.`);
      }
    };
    check(config.layout, ["list", "grid"], "layout");
    check(config.sort, ["config", "occupied_first", "name"], "sort");
    check(config.image, ["area", "none"], "image");
    check(config.since, ["room", "member", "none"], "since");
    check(config.scroll, ["auto", "always", "never"], "scroll");
    presenceHeight(config.height);
    check((config.members || {}).display, ["avatar", "name", "icon", "avatar_name"], "members.display");

    const members = {
      display: "avatar",
      attribute: "family_members",
      unknown_label: "Guest",
      guest_label: "Guest",
      ...(config.members || {}),
    };
    if (!(config.members || {}).guest_label_plural) {
      members.guest_label_plural = (config.members || {}).guest_label ? `${members.guest_label}s` : "Guests";
    }
    const colors = {
      occupied: (config.colors || {}).occupied || DEFAULT_COLORS.occupied,
      empty: (config.colors || {}).empty || DEFAULT_COLORS.empty,
      name: (config.colors || {}).name || DEFAULT_COLORS.name,
      secondary: (config.colors || {}).secondary || DEFAULT_COLORS.secondary,
    };
    this._config = { ...DEFAULTS, ...config, rooms: config.rooms || null, members, colors };
    this._rows = new Map();
    this._snapshot = [];
    this._build();
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config || !this.shadowRoot.querySelector("ha-card")) return;
    const next = this._collect();
    if (next.length === this._snapshot.length && next.every((s, i) => s === this._snapshot[i])) return;
    this._update();
  }

  _collect() {
    const h = this._hass;
    const out = [h.areas, h.entities, h.devices, h.floors, h.locale];
    this._rooms().forEach((r) => {
      out.push(h.states[r.entity]);
      const occ = h.states[r.entity]?.attributes?.occupancy_sensor;
      if (occ) out.push(h.states[occ]);
    });
    this._config.people.forEach((p) => {
      out.push(h.states[p.entity]);
      if (p.room) out.push(h.states[p.room]);
    });
    // Person entities are looked up by name when not mapped, so watch them all.
    Object.keys(h.states).forEach((id) => {
      if (id.startsWith("person.")) out.push(h.states[id]);
    });
    return out;
  }

  getCardSize() {
    const n = this._visible || this._config?.rooms?.length || 1;
    const rows = this._config?.layout === "grid" ? Math.ceil(n / 2) * 2 : n;
    return rows + (this._config?.title ? 1 : 0);
  }

  getGridOptions() {
    const rows = this.getCardSize();
    return { columns: 12, min_columns: 4, rows, min_rows: Math.min(rows, 2) };
  }

  _color(value) {
    const passthrough = ["transparent", "inherit", "currentcolor", "initial", "unset"];
    if (typeof value === "string" && /^[a-z]+(-[a-z]+)*$/i.test(value) && !passthrough.includes(value.toLowerCase())) {
      return `var(--${value}-color)`;
    }
    return value;
  }

  _build() {
    const c = this._config;
    const grid = c.layout === "grid";
    const cols = Number(c.columns) > 0 ? `repeat(${Number(c.columns)}, minmax(0, 1fr))` : "repeat(auto-fill, minmax(150px, 1fr))";
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block; min-width: 0; height: ${presenceHeight(c.height) || "100%"};
          --occ: ${this._color(c.colors.occupied)};
          --emp: ${this._color(c.colors.empty)};
          --nm: ${this._color(c.colors.name)};
          --sec: ${this._color(c.colors.secondary)};
        }
        ha-card { box-sizing: border-box; height: 100%; padding: ${grid ? "8px" : "8px 0"}; overflow: hidden; display: flex; flex-direction: column; }
        /* When the dashboard gives the card a fixed height (grid_options rows), the list scrolls inside it. */
        .list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
        .title, .empty-text { flex: none; }
        ${this._noScrollCss()}
        .title {
          padding: 8px ${grid ? "8px" : "16px"} 4px;
          font-size: var(--ha-card-header-font-size, 20px); font-weight: 500; line-height: 1.3;
          color: var(--ha-card-header-color, var(--primary-text-color));
        }
        .empty-text { padding: 12px 16px; color: var(--sec); font-size: 14px; }
        .item { cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
        .item.none { cursor: default; }
        .item:focus-visible { background: var(--secondary-background-color); }
        .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .thumb ha-icon { --mdc-icon-size: 24px; color: var(--sec); }
        .name { font-weight: 500; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--nm); }
        .sub { font-size: 12px; line-height: 1.3; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--sec); }
        .sub:empty { display: none; }
        .members { display: flex; align-items: center; min-width: 0; }
        .m {
          box-sizing: border-box; width: var(--msize); height: var(--msize); border-radius: 50%;
          display: flex; align-items: center; justify-content: center; overflow: hidden; flex: none;
          background: var(--secondary-background-color); color: var(--secondary-text-color);
          border: 2px solid var(--card-background-color, #fff); --mdc-icon-size: calc(var(--msize) * 0.6);
        }
        .m + .m { margin-left: -8px; }
        .m img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .mchips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px 10px; min-width: 0; }
        .mchip { display: flex; align-items: center; gap: 6px; min-width: 0; }
        .mlabel { font-size: 13px; color: var(--nm); white-space: nowrap; }
        .mnames { font-size: 13px; color: var(--sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .micons { display: flex; gap: 2px; --mdc-icon-size: 22px; color: var(--occ); }
        ${
          grid
            ? `
        .list { display: grid; grid-template-columns: ${cols}; gap: 8px; }
        .item { position: relative; border-radius: 12px; overflow: hidden; min-height: 96px; aspect-ratio: 16 / 10; background: var(--secondary-background-color); box-shadow: 0 0 0 2px transparent; transition: opacity .3s, box-shadow .3s; --msize: 28px; }
        .item.occupied { box-shadow: 0 0 0 2px var(--occ); }
        .item.empty { opacity: .6; }
        .item.empty .thumb img { filter: grayscale(.8); }
        .thumb { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
        .item:not(.noimg) .thumb::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,.7), rgba(0,0,0,0) 65%); }
        .text { position: absolute; left: 10px; right: 10px; bottom: 8px; min-width: 0; }
        .name { font-size: 15px; }
        .item:not(.noimg) .name { color: #fff; }
        .item:not(.noimg) .sub { color: rgba(255,255,255,.8); }
        .members { position: absolute; top: 8px; right: 8px; max-width: calc(100% - 16px); }
        .item:not(.noimg) .mnames { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.6); }
        .item:not(.noimg) .micons { color: #fff; }
        .item:not(.noimg) .mlabel { color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.6); }
        .item.chips .members { top: 6px; }
        .item:not(.noimg) .m { border-color: rgba(255,255,255,.9); }
        .thumb ha-icon { --mdc-icon-size: 40px; opacity: .5; }`
            : `
        .item { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 14px; padding: 6px 16px; --msize: 32px; transition: opacity .3s; }
        .thumb { box-sizing: border-box; width: 48px; height: 48px; border-radius: 12px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: var(--secondary-background-color); border: 2px solid transparent; transition: border-color .3s; }
        .item.occupied .thumb { border-color: var(--occ); }
        .item.empty { opacity: .6; }
        .item.empty .thumb img { filter: grayscale(.8); }
        .name { font-size: 16px; }
        .members { justify-content: flex-end; max-width: 45vw; }`
        }
      </style>
      <ha-card>
        ${c.title ? `<div class="title"></div>` : ""}
        <div class="list"></div>
        <div class="empty-text" hidden></div>
      </ha-card>`;
    if (c.title) this.shadowRoot.querySelector(".title").textContent = c.title;
  }

  // With a fixed height the list scrolls inside the card. On a phone that is
  // awkward, so by default (scroll: auto) the card shows every room below the
  // breakpoint instead; "never" does so at every width.
  _noScrollCss() {
    const c = this._config;
    // A fixed height always scrolls, at every width.
    if (c.scroll === "always" || presenceHeight(c.height)) return "";
    const rules = `
          :host { height: auto; }
          ha-card { height: auto; overflow: visible; }
          .list { overflow: visible; }`;
    if (c.scroll === "never") return rules;
    const bp = Number(c.scroll_breakpoint) > 0 ? Number(c.scroll_breakpoint) : 768;
    return `@media (max-width: ${bp - 1}px) {${rules}
        }`;
  }

  // ---- data lookups ----
  // The rooms to show: the configured list, or every People sensor of the integration.
  _rooms() {
    if (this._config.rooms) return this._config.rooms;
    const reg = this._hass?.entities || {};
    return Object.keys(reg)
      .filter((id) => reg[id].platform === "unifi_room_presence" && reg[id].translation_key === "people")
      .sort()
      .map((entity) => ({ entity }));
  }

  _area(room) {
    const h = this._hass;
    let areaId = null;
    const areas = h.areas || {};
    if (room.area) {
      areaId = areas[room.area] ? room.area : Object.keys(areas).find((id) => (areas[id].name || "").toLowerCase() === String(room.area).toLowerCase());
    } else {
      const reg = h.entities?.[room.entity];
      areaId = reg?.area_id || (reg?.device_id ? h.devices?.[reg.device_id]?.area_id : null);
    }
    const area = areaId ? areas[areaId] : undefined;
    const floor = area?.floor_id ? h.floors?.[area.floor_id] : undefined;
    return { area, floor };
  }

  _roomName(room, area, state) {
    if (room.name) return room.name;
    if (area?.name) return area.name;
    const deviceName = this._hass.devices?.[this._hass.entities?.[room.entity]?.device_id]?.name;
    if (deviceName) return deviceName;
    const fn = state?.attributes?.friendly_name;
    return fn ? fn.replace(/^room presence\s+/i, "").replace(/\s+people$/i, "") : room.entity;
  }

  _findPerson(key) {
    const k = key.toLowerCase();
    if (k.startsWith("person.")) {
      const st = this._hass.states[k];
      return {
        key: k,
        label: st?.attributes?.friendly_name || k.slice(7).replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()),
        picture: st?.attributes?.entity_picture || "",
        icon: st?.attributes?.icon || "mdi:account",
        roomSensor: this._config.people.find((p) => p.entity === k)?.room,
      };
    }
    const mapped = this._config.people.find((p) => (p.name || "").toLowerCase() === k);
    const states = this._hass.states;
    let entityId = mapped?.entity;
    if (!entityId) {
      entityId = Object.keys(states).find((id) => id.startsWith("person.") && (id.slice(7) === k || id.slice(7).startsWith(`${k}_`)));
    }
    if (!entityId) {
      entityId = Object.keys(states).find((id) => {
        if (!id.startsWith("person.")) return false;
        const fn = (states[id].attributes?.friendly_name || "").toLowerCase();
        return fn === k || fn.split(" ")[0] === k;
      });
    }
    const st = entityId ? states[entityId] : undefined;
    return {
      key: k,
      label: mapped?.label || k.replace(/\b\w/g, (m) => m.toUpperCase()),
      picture: st?.attributes?.entity_picture || "",
      icon: mapped?.icon || st?.attributes?.icon || "mdi:account",
      roomSensor: mapped?.room,
    };
  }

  _parseMembers(state) {
    const attrs = state?.attributes || {};
    // A People sensor lists its people itself; otherwise use the configured attribute.
    const raw = Array.isArray(attrs.people) && attrs[this._config.members.attribute] === undefined ? attrs.people : attrs[this._config.members.attribute];
    let list = [];
    let guest = false;
    if (Array.isArray(raw)) {
      list = raw.map((x) => String(x).trim()).filter(Boolean);
    } else if (typeof raw === "string") {
      const t = raw.trim().toLowerCase();
      if (t === "unknown") guest = true;
      else if (t && t !== "empty" && t !== "none") list = raw.split(",").map((x) => x.trim()).filter(Boolean);
    }
    return { list, guest };
  }

  _formatSince(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const language = this._hass?.locale?.language || undefined;
    const now = new Date();
    const time = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit" }).format(d);
    if (d.toDateString() === now.toDateString()) return time;
    if ((now - d) / 86400000 < 7) return `${new Intl.DateTimeFormat(language, { weekday: "short" }).format(d)} ${time}`;
    return `${new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(d)} ${time}`;
  }

  _describe(room) {
    const c = this._config;
    const state = this._hass.states[room.entity];
    const { area, floor } = this._area(room);
    // A People sensor counts the people; its occupancy sensor (if the room has one) says
    // the room is occupied even when nobody has been placed in it.
    const isPeople = Array.isArray(state?.attributes?.people);
    const occId = isPeople ? state.attributes.occupancy_sensor : null;
    const occState = occId ? this._hass.states[occId] : undefined;
    const parsed = this._parseMembers(state);
    const guestIds = isPeople && c.display_guests !== false && Array.isArray(state.attributes.guests) ? state.attributes.guests.map(String) : [];
    const guestsPlaced = guestIds.length > 0;
    const occupied = isPeople ? occState?.state === "on" || parsed.list.length > 0 || guestsPlaced : state?.state === "on";
    const { list, guest } = occupied ? (isPeople ? { list: parsed.list, guest: parsed.list.length === 0 } : parsed) : { list: [], guest: false };
    const members = list.map((k) => this._findPerson(k));
    // Guest devices placed in the room, one entry each; "unknown" (the room is on, nobody placed) is one entry.
    const guestDevices = guestIds.map((id) => {
      const gs = this._hass.states[id];
      return { label: gs?.attributes?.friendly_name || id, icon: gs?.attributes?.icon || "mdi:cellphone" };
    });
    const showGuest = occupied && !guestsPlaced && members.length === 0 && guest;

    let image = "";
    if (room.image) image = room.image;
    else if (c.image !== "none" && area?.picture) image = area.picture;

    let sub = "";
    const sinceState = occState || state;
    if (c.show_since && c.since !== "none" && sinceState?.last_changed) {
      const roomSince = this._formatSince(sinceState.last_changed);
      if (!occupied) {
        sub = roomSince ? `Empty since ${roomSince}` : "Empty";
      } else if (c.since === "member" && members.length) {
        const parts = members.map((m) => {
          const ps = m.roomSensor ? this._hass.states[m.roomSensor] : undefined;
          return { m, t: ps?.last_changed ? this._formatSince(ps.last_changed) : roomSince };
        });
        sub = parts.length === 1 ? `since ${parts[0].t}` : parts.map((p) => `${p.m.label} ${p.t}`).join(" · ");
      } else if (roomSince) {
        sub = `since ${roomSince}`;
      }
    } else if (!occupied && sinceState) {
      sub = "Empty";
    }

    return {
      id: room.entity,
      room,
      name: this._roomName(room, area, state),
      occupied,
      unavailable: !state,
      members,
      guest: showGuest,
      guestDevices,
      image,
      icon: room.icon || area?.icon || state?.attributes?.icon || "mdi:door",
      sub,
      floorIds: floor ? [area.floor_id, String(floor.name || "").toLowerCase()] : [],
    };
  }

  _floorMatches(item) {
    const f = this._config.floor;
    if (f === null || f === undefined || f === "") return true;
    const wanted = (Array.isArray(f) ? f : [f]).map((x) => String(x).toLowerCase());
    return item.floorIds.some((id) => wanted.includes(String(id).toLowerCase()));
  }

  _update() {
    const c = this._config;
    const list = this.shadowRoot.querySelector(".list");
    let items = this._rooms().map((r) => this._describe(r)).filter((i) => this._floorMatches(i));
    if (c.only_occupied) items = items.filter((i) => i.occupied);
    if (c.sort === "name") items.sort((a, b) => a.name.localeCompare(b.name, this._hass.locale?.language));
    else if (c.sort === "occupied_first") {
      items = items.map((x, i) => [x, i]).sort((a, b) => Number(b[0].occupied) - Number(a[0].occupied) || a[1] - b[1]).map((x) => x[0]);
    }
    this._visible = items.length;

    const emptyEl = this.shadowRoot.querySelector(".empty-text");
    if (items.length === 0) {
      this.style.display = c.empty_text === "" ? "none" : "";
      emptyEl.hidden = false;
      emptyEl.textContent = c.empty_text ?? "";
    } else {
      this.style.display = "";
      emptyEl.hidden = true;
    }

    const seen = new Set();
    items.forEach((item, index) => {
      seen.add(item.id);
      let el = this._rows.get(item.id);
      if (!el) {
        el = this._createItem(item.id);
        this._rows.set(item.id, el);
      }
      this._fill(el, item);
      if (list.children[index] !== el) list.insertBefore(el, list.children[index] || null);
    });
    this._rows.forEach((el, id) => {
      if (!seen.has(id)) {
        el.remove();
        this._rows.delete(id);
      }
    });
    this._snapshot = this._collect();
  }

  _createItem(id) {
    const el = document.createElement("div");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.dataset.entity = id;
    el.innerHTML = `<div class="thumb"></div><div class="text"><div class="name"></div><div class="sub"></div></div><div class="members"></div>`;
    this._bindActions(el, id);
    return el;
  }

  _fill(el, item) {
    const c = this._config;
    const none = this._actionFor(item.id, "tap").action === "none";
    el.className = `item ${item.occupied ? "occupied" : "empty"}${item.image ? "" : " noimg"}${none ? " none" : ""}${c.members.display === "avatar_name" ? " chips" : ""}`;
    el.setAttribute("aria-label", `${item.name}: ${item.occupied ? item.members.map((m) => m.label).join(", ") || c.members.unknown_label : "empty"}`);

    const thumb = el.querySelector(".thumb");
    const sig = item.image ? `img:${item.image}` : `icon:${item.icon}`;
    if (thumb.dataset.sig !== sig) {
      thumb.dataset.sig = sig;
      thumb.textContent = "";
      if (item.image) {
        const img = document.createElement("img");
        img.alt = "";
        img.src = item.image;
        thumb.appendChild(img);
      } else {
        const icon = document.createElement("ha-icon");
        icon.setAttribute("icon", item.icon);
        icon.icon = item.icon;
        thumb.appendChild(icon);
      }
    }
    el.querySelector(".name").textContent = item.name;
    el.querySelector(".sub").textContent = item.sub;
    this._fillMembers(el.querySelector(".members"), item);
  }

  _fillMembers(box, item) {
    const mode = this._config.members.display;
    const people = item.members.map((m) => ({ label: m.label, picture: m.picture, icon: m.icon }));
    const guestLabel = this._config.members.guest_label;
    const devices = item.guestDevices || [];
    if (item.guest) people.push({ label: this._config.members.unknown_label, picture: "", icon: "mdi:account-question" });
    else if (devices.length) {
      // One guest_label in a name or avatar display, like the Occupied sensor's `names`;
      // the icon display shows one icon per guest device, taken from its entity.
      if (mode === "icon") devices.forEach((d) => people.push({ label: d.label, picture: "", icon: d.icon }));
      else people.push({ label: devices.length > 1 ? this._config.members.guest_label_plural : guestLabel, picture: "", icon: "mdi:account-question" });
    }
    const sig = JSON.stringify([mode, people]);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.textContent = "";
    if (people.length === 0) return;
    if (mode === "name") {
      const span = document.createElement("span");
      span.className = "mnames";
      span.textContent = people.map((p) => p.label).join(", ");
      box.appendChild(span);
    } else if (mode === "icon") {
      const wrap = document.createElement("span");
      wrap.className = "micons";
      people.forEach((p) => {
        const icon = document.createElement("ha-icon");
        icon.setAttribute("icon", p.icon);
        icon.icon = p.icon;
        icon.title = p.label;
        wrap.appendChild(icon);
      });
      box.appendChild(wrap);
    } else {
      const withNames = mode === "avatar_name";
      const holder = withNames ? document.createElement("span") : box;
      if (withNames) {
        holder.className = "mchips";
        box.appendChild(holder);
      }
      people.forEach((p) => {
        const m = document.createElement("span");
        m.className = "m";
        m.title = p.label;
        if (p.picture) {
          const img = document.createElement("img");
          img.alt = p.label;
          img.src = p.picture;
          m.appendChild(img);
        } else {
          const icon = document.createElement("ha-icon");
          icon.setAttribute("icon", p.icon);
          icon.icon = p.icon;
          m.appendChild(icon);
        }
        if (withNames) {
          const chip = document.createElement("span");
          chip.className = "mchip";
          chip.appendChild(m);
          const label = document.createElement("span");
          label.className = "mlabel";
          label.textContent = p.label;
          chip.appendChild(label);
          holder.appendChild(chip);
        } else {
          holder.appendChild(m);
        }
      });
    }
  }

  // ---- actions ----
  _actionFor(entityId, kind) {
    const map = { tap: "tap_action", hold: "hold_action", double: "double_tap_action" };
    const room = (this._config.rooms || []).find((r) => r.entity === entityId);
    const cfg = (room && room[map[kind]]) || this._config[map[kind]];
    return cfg && cfg.action ? cfg : { action: "none" };
  }

  _bindActions(el, entityId) {
    let holdTimer, clickTimer;
    let held = false;
    let lastClick = 0;
    const hasDouble = () => this._actionFor(entityId, "double").action !== "none";
    el.addEventListener("pointerdown", () => {
      held = false;
      if (this._actionFor(entityId, "hold").action === "none") return;
      holdTimer = setTimeout(() => {
        held = true;
        this._run(entityId, "hold");
      }, 500);
    });
    const cancel = () => clearTimeout(holdTimer);
    ["pointerup", "pointerleave", "pointercancel"].forEach((t) => el.addEventListener(t, cancel));
    el.addEventListener("click", () => {
      if (held) {
        held = false;
        return;
      }
      if (!hasDouble()) return this._run(entityId, "tap");
      const now = Date.now();
      if (now - lastClick < 250) {
        clearTimeout(clickTimer);
        lastClick = 0;
        return this._run(entityId, "double");
      }
      lastClick = now;
      clickTimer = setTimeout(() => this._run(entityId, "tap"), 250);
    });
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        this._run(entityId, "tap");
      }
    });
  }

  _run(entityId, kind) {
    const cfg = this._actionFor(entityId, kind);
    const fire = (type, detail) => this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
    switch (cfg.action) {
      case "more-info":
        fire("hass-more-info", { entityId: cfg.entity || entityId });
        break;
      case "navigate":
        if (cfg.navigation_path) {
          window.history.pushState(null, "", cfg.navigation_path);
          fire("location-changed", { replace: !!cfg.navigation_replace });
        }
        break;
      case "url":
        if (cfg.url_path) window.open(cfg.url_path, cfg.new_tab === false ? "_self" : "_blank");
        break;
      case "toggle":
        this._hass?.callService("homeassistant", "toggle", { entity_id: cfg.entity || entityId });
        break;
      case "perform-action":
      case "call-service": {
        const full = cfg.perform_action || cfg.service;
        if (full && full.includes(".")) {
          const [domain, service] = full.split(".", 2);
          this._hass?.callService(domain, service, cfg.data || cfg.service_data || {}, cfg.target);
        }
        break;
      }
      default:
        break;
    }
  }

  static getConfigForm() {
    const select = (name, options) => ({ name, selector: { select: { mode: "dropdown", options } } });
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        {
          name: "rooms",
          selector: {
            object: {
              multiple: true,
              label_field: "entity",
              fields: {
                entity: { required: true, label: "Room sensor", selector: { entity: { domain: ["sensor", "binary_sensor"] } } },
                name: { label: "Name", selector: { text: {} } },
                image: { label: "Image URL", selector: { text: {} } },
                icon: { label: "Icon", selector: { icon: {} } },
                area: { label: "Area", selector: { area: {} } },
              },
            },
          },
        },
        {
          type: "expandable",
          name: "behavior",
          title: "Behavior",
          icon: "mdi:tune-variant",
          flatten: true,
          schema: [
            { name: "only_occupied", selector: { boolean: {} } },
            { name: "floor", selector: { floor: { multiple: true } } },
            select("sort", [
              { value: "config", label: "As listed" },
              { value: "occupied_first", label: "Occupied first" },
              { value: "name", label: "Name" },
            ]),
            { name: "display_guests", selector: { boolean: {} } },
            { name: "show_since", selector: { boolean: {} } },
            select("since", [
              { value: "room", label: "Room" },
              { value: "member", label: "Each person" },
              { value: "none", label: "None" },
            ]),
            { name: "empty_text", selector: { text: {} } },
          ],
        },
        {
          type: "expandable",
          name: "appearance",
          title: "Appearance",
          icon: "mdi:palette-outline",
          flatten: true,
          schema: [
            select("layout", [{ value: "list", label: "List" }, { value: "grid", label: "Grid" }]),
            { name: "columns", selector: { number: { min: 1, max: 8, mode: "box" } } },
            { name: "height", selector: { number: { min: 40, max: 2000, mode: "box", unit_of_measurement: "px" } } },
            select("image", [{ value: "area", label: "Area picture" }, { value: "none", label: "None" }]),
            select("scroll", [
              { value: "auto", label: "Auto (off on phones)" },
              { value: "always", label: "Always" },
              { value: "never", label: "Never" },
            ]),
            { name: "scroll_breakpoint", selector: { number: { min: 320, max: 2000, mode: "box", unit_of_measurement: "px" } } },
          ],
        },
        {
          type: "expandable",
          name: "members",
          title: "Members",
          icon: "mdi:account-multiple-outline",
          schema: [
            select("display", [
              { value: "avatar", label: "Avatar" },
              { value: "name", label: "Name" },
              { value: "icon", label: "Icon" },
              { value: "avatar_name", label: "Avatar and name" },
            ]),
            { name: "attribute", selector: { text: {} } },
            { name: "unknown_label", selector: { text: {} } },
            { name: "guest_label", selector: { text: {} } },
            { name: "guest_label_plural", selector: { text: {} } },
          ],
        },
        {
          name: "people",
          selector: {
            object: {
              multiple: true,
              label_field: "name",
              fields: {
                name: { required: true, label: "Member name", selector: { text: {} } },
                entity: { label: "Person", selector: { entity: { domain: "person" } } },
                room: { label: "Person room sensor", selector: { entity: { domain: "sensor" } } },
                label: { label: "Display name", selector: { text: {} } },
              },
            },
          },
        },
        {
          type: "expandable",
          name: "colors",
          title: "Colors",
          icon: "mdi:palette",
          schema: [
            { name: "occupied", selector: { ui_color: {} } },
            { name: "empty", selector: { ui_color: {} } },
            { name: "name", selector: { ui_color: {} } },
            { name: "secondary", selector: { ui_color: {} } },
          ],
        },
        {
          type: "expandable",
          name: "interactions",
          title: "Interactions",
          icon: "mdi:gesture-tap",
          flatten: true,
          schema: [
            { name: "tap_action", selector: { ui_action: {} } },
            { name: "hold_action", selector: { ui_action: {} } },
            { name: "double_tap_action", selector: { ui_action: {} } },
          ],
        },
      ],
      computeLabel: (schema) => schema.name.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase()),
      computeHelper: (schema) => ({
        floor: "Only rooms whose area is on these floors. Leave empty for every floor.",
        height: "Fixed card height. A long list scrolls inside the card (see Scroll). Leave empty for as tall as the content. YAML also accepts a CSS length such as 30vh.",
      })[schema.name],
    };
  }

  static getStubConfig(hass) {
    const reg = hass?.entities || {};
    if (Object.values(reg).some((e) => e.platform === "unifi_room_presence" && e.translation_key === "people")) return {};
    const room = hass ? Object.keys(hass.states).find((id) => id.startsWith("binary_sensor.room_presence_")) : undefined;
    return { rooms: [{ entity: room || "binary_sensor.room_presence_kitchen" }] };
  }
}

if (!customElements.get("room-presence-card")) {
  customElements.define("room-presence-card", RoomPresenceCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "room-presence-card",
  name: "Room Presence Card",
  description: "Shows who is in each room, with area pictures, as a list or grid.",
  preview: true,
});
