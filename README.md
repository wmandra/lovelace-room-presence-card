# Room Presence Card

A Home Assistant dashboard card that shows who is in each room. Each room is a
row (list) or an image tile (grid). The room's name and picture come from its
Home Assistant area, and the people in it can be shown as avatars, names or
icons.

It is made to go with the
[UniFi Room Presence](https://github.com/wmandra/unifi_room_presence)
integration, which keeps a *People* sensor for every room. With it the card needs
no configuration. Its companion card for people is the
[Person Presence Card](https://github.com/wmandra/lovelace-person-presence-card).

> **Status:** early release. Options may change between versions.

## Features

- List and grid layouts.
- Zero configuration with the UniFi Room Presence integration: every room is found automatically.
- Room name, picture and icon taken from the room sensor's area (or its
  device's area); each can be overridden per room.
- Occupied rooms are highlighted, empty rooms are dimmed, or hidden with
  `only_occupied`.
- "since 4:02 PM" for the room, or for each person.
- People shown as avatars, names, icons, or avatars with names; names are matched to person entities
  automatically.
- Filter by floor, sort by name or occupied first.
- Colors accept CSS values or bare theme names (`red`, `primary`, `green`).
- Card-level and per-room tap, hold and double-tap actions.
- Visual editor support in the dashboard card editor, with the options in collapsible groups: Behavior (with the floor filter), Appearance (with the height), Members, Colors and Interactions. The per-room actions and the `icon` of a mapped person are YAML only.
- Live preview in the card picker.

## Installation

### HACS (custom repository)

1. In HACS, add `https://github.com/wmandra/lovelace-room-presence-card` as a
   custom repository with the dashboard (frontend) category.
2. Install **Room Presence Card** and reload the browser.

### Manual

1. Copy `lovelace-room-presence-card.js` into your `config/www/` folder.
2. Add it as a dashboard resource of type *JavaScript module*:
   `/local/lovelace-room-presence-card.js`.

## Configuration

With the [UniFi Room Presence](https://github.com/wmandra/unifi_room_presence)
integration, nothing else is needed. The card finds the integration's *People*
sensors (one per room), and takes each room's name and picture from its area and
who is in it from the sensor:

```yaml
type: custom:room-presence-card
```

Without the integration, or to choose and order the rooms yourself, list them:

```yaml
type: custom:room-presence-card
rooms:
  - entity: binary_sensor.room_presence_kitchen
  - entity: binary_sensor.room_presence_living_room
```

Grid of occupied rooms, people shown as avatars, with per-person times:

```yaml
type: custom:room-presence-card
title: Rooms
layout: grid
only_occupied: true
since: member
rooms:
  - entity: binary_sensor.room_presence_kitchen
  - entity: binary_sensor.room_presence_living_room
people:
  - name: alex
    entity: person.alex
    room: sensor.room_presence_alex
tap_action:
  action: navigate
  navigation_path: rooms
```

### The room sensors

With the integration, each room is its *People* sensor: the state is how many
people are there and the attribute `people` lists their person entities. The room
is occupied when it has people, or when its `occupancy_sensor` attribute (the
room's occupancy sensor from the integration's configuration, if it has one) is
`on`; occupied with nobody placed is shown as a guest. "Since" follows the
occupancy sensor when there is one. A *People* sensor can also be listed under
`rooms` to choose, order or rename rooms.

Otherwise each room is a `binary_sensor` that is `on` when the room is occupied. The
people in it come from an attribute (default `family_members`) holding names
such as `alex, sam`, a list of names, `empty`, or `unknown`. `unknown` means the
room is occupied by someone who could not be identified and is shown as a guest.
A room sensor without that attribute simply shows no people.

### Options

| Option | Default | Description |
| --- | --- | --- |
| `title` | none | Heading shown above the card. |
| `rooms` | every room of the integration | List of rooms (see below). Leave it out to show the integration's *People* sensors. |
| `layout` | `list` | `list` or `grid`. |
| `columns` | auto | Grid only: a fixed number of columns. Default fits as many as the width allows. |
| `only_occupied` | `false` | Show only occupied rooms. |
| `floor` | none | Only rooms whose area is on these floors. A floor id, a floor name, or a list. |
| `sort` | `config` | `config` (as listed), `occupied_first`, or `name`. |
| `image` | `area` | `area` uses the area picture, `none` never shows pictures. |
| `members.display` | `avatar` | `avatar`, `name`, `icon`, or `avatar_name` (picture with the name beside it). |
| `members.attribute` | `family_members` | Attribute of the room sensor listing who is there. A *People* sensor's `people` attribute is used when this one is absent. |
| `members.unknown_label` | `Guest` | Name used when the room is occupied by someone unidentified. |
| `members.guest_label` | `Guest` | Name used when one guest device is placed in the room (see `display_guests`). |
| `members.guest_label_plural` | `Guests` | Name used when more than one guest device is placed there. Defaults to `guest_label` plus `s` when only `guest_label` is set. |
| `people` | none | Map a member name to a person entity (see below). |
| `display_guests` | `true` | Show the guest devices placed in a room (the *People* sensor's `guests` attribute, a list of tracker entity ids) next to any people. Set `false` to ignore them. With `members.display` `name` or `avatar` they appear once, as `Guest` (the `guest_label`) or `Guests` (the `guest_label_plural`) for more than one device; with `icon` each guest device gets its own icon, taken from its entity. |
| `show_since` | `true` | Show when the room became occupied or empty. |
| `since` | `room` | `room`, `member` (each person's own time, needs `people[].room`), or `none`. |
| `height` | none | A fixed card height: a number of pixels (`344`) or a CSS length (`"30vh"`, `"calc(100dvh - 105px)"`). The title stays put and the list scrolls inside the card, without chaining the scroll to the page. It applies at every screen width and takes the place of `scroll`. Unset, the card is as tall as its content (or follows `grid_options` rows, see below). |
| `scroll` | `auto` | What a fixed card height does to a long list. `auto` scrolls the list inside the card on tablets and desktops and shows every room on phones; `always` and `never` do it at every width. |
| `scroll_breakpoint` | `768` | Width in pixels at and above which `auto` scrolls. |
| `empty_text` | `No rooms occupied` | Shown when no rooms are visible. Set to `""` to hide the card instead. |
| `tap_action` | `more-info` | Standard action; opens the room sensor. |
| `hold_action` | `none` | Standard action. |
| `double_tap_action` | `none` | Standard action. |
| `colors` | see below | Colors. |

Each entry in `rooms`:

| Option | Description |
| --- | --- |
| `entity` | Required. The room's *People* sensor, or an occupancy `binary_sensor`. |
| `name` | Replaces the area's name. |
| `image` | Image URL, replaces the area picture. |
| `icon` | Icon used when there is no picture. |
| `area` | Area id or name, when the sensor itself has no area. |
| `tap_action`, `hold_action`, `double_tap_action` | Replace the card-level action for this room. |

Each entry in `people` (optional):

| Option | Description |
| --- | --- |
| `name` | Required. The name as it appears in the room attribute. |
| `entity` | The person entity, for the avatar. |
| `room` | A sensor whose last change is when this person entered their current room (used by `since: member`). |
| `label` | Display name. Default: the member name, capitalized. |
| `icon` | Icon used when there is no avatar picture. |

A member given as a person entity id (as a *People* sensor lists them) is used as
is. A member name that is not listed is matched to a person entity whose id equals
the name or starts with it (`alex` matches `person.alex_smith`), or whose
friendly name's first word is the name.

Supported actions: `more-info`, `navigate`, `url`, `toggle`, `perform-action`
and `none`.

### Colors

| Option | Default |
| --- | --- |
| `colors.occupied` | `var(--state-active-color, var(--success-color))` (outline around occupied rooms) |
| `colors.empty` | `var(--disabled-text-color)` |
| `colors.name` | `var(--primary-text-color)` |
| `colors.secondary` | `var(--secondary-text-color)` |

Values are CSS colors, `var(--theme-variable)`, or bare theme names such as
`red`, which means `var(--red-color)`. Text over a picture in the grid layout
stays white so it remains readable.

## Card height

The simplest way to fix the height is the `height` option (for example `height: 344`). The list then scrolls inside the card at every screen width, and `scroll` is ignored. If your dashboard shows different cards on phones and tablets with visibility rules, give each its own `height`.

The card is as tall as its content by default. If you give it a fixed height with
`grid_options` (for example `rows: 4`), the list scrolls inside the card on tablets
and desktops. On phones (below `scroll_breakpoint`, 768 px) the card shows every
room instead, which usually suits a single narrow column better. Use `scroll:
always` to scroll at every width, or `scroll: never` to show every room at every
width. With `rows: auto`, or no `rows`, the card always shows every room.

When the list is not scrolling, a card with a fixed `rows` value can be taller than
the space the dashboard reserved for it. If the cards below it overlap on your
phone, give the card `rows: auto` there with a screen visibility rule.

## Development

```
pip install playwright
playwright install chromium
python tests/test_card.py
```

## License

[MIT](LICENSE)

---

Developed with the assistance of Claude.ai.
