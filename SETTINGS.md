# Orbix Settings Reference

All settings are stored in `settings.json` in the app config directory (`%APPDATA%/bloom/`). The file is a flat JSON object with `bloom-` prefixed keys. Orbix watches this file for external changes and applies them in real-time.

## Quick Start

Edit `settings.json` with any text editor while Orbix is running. Changes are applied immediately — no restart required.

```json
{
	"bloom-dock-enabled": "true",
	"bloom-dock-mode": "smart",
	"bloom-theme-mode": "dark",
	"bloom-scale": "1.0"
}
```

## Settings Keys

### Dock

| Key                                | Type                             | Default       | Description                                                                                                                                                                      |
| ---------------------------------- | -------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bloom-dock-enabled`               | `"true"` / `"false"`             | `"true"`      | Show or hide the Orbix Dock (taskbar replacement).                                                                                                                               |
| `bloom-dock-mode`                  | `"fixed"` / `"smart"` / `"peek"` | `"smart"`     | Dock visibility behavior. **fixed** = always visible as AppBar. **smart** = auto-hide when overlapped by fullscreen apps. **peek** = hidden until cursor approaches bottom edge. |
| `bloom-dock-preview-enabled`       | `"true"` / `"false"`             | `"true"`      | Show window thumbnail previews when hovering dock icons.                                                                                                                         |
| `bloom-dock-icon-only`             | `"true"` / `"false"`             | `"false"`     | Minimal icon-only style (no background/padding around icons).                                                                                                                    |
| `bloom-dock-separator-enabled`     | `"true"` / `"false"`             | `"true"`      | Show a divider between pinned and unpinned dock apps when unpinned apps are present. Unpinned apps remain on the right when disabled.                                            |
| `bloom-start-icon`                 | icon key / `custom:<data URI>`   | `"default"`   | Start button icon: `default`, `bloom-colorful`, `bloom-golden`, `bloom-biscuit`, `windows`, or `custom:` followed by an uploaded image's data URI.                               |
| `bloom-dock-adaptive`              | `"true"` / `"false"`             | `"false"`     | Fixed dock only. Stretch the dock to full width like a traditional taskbar while a window is maximized, and contract back when it's restored.                                    |
| `bloom-dock-win-number-enabled`    | `"true"` / `"false"`             | `"true"`      | When the taskbar is replaced, Win+1 through Win+9 activate the matching pinned dock app (focus/minimize if running, launch otherwise) instead of the native taskbar slots.       |
| `bloom-dock-extras-position`       | `"off"` / `"left"` / `"right"`   | `"off"`       | Show a dock extras section with drives, folders and the Recycle Bin beside the app icons, on the left or right side of the dock.                                                 |
| `bloom-dock-extras-drives`         | `"true"` / `"false"`             | `"true"`      | Show fixed, removable (with media) and connected mapped network drives in the dock extras. Empty card readers and unloaded discs are hidden.                                     |
| `bloom-dock-extras-recycle-bin`    | `"true"` / `"false"`             | `"true"`      | Show the Recycle Bin in the dock extras. The icon reflects whether the bin holds anything.                                                                                       |
| `bloom-dock-extras-folders`        | comma-separated ids              | `"downloads"` | Known folders in the dock extras: any of `desktop`, `downloads`, `documents`, `pictures`, `music`, `videos`, or `"none"` for no folders.                                         |
| `bloom-dock-extras-custom-folders` | JSON array                       | `"[]"`        | User-added folders, e.g. `[{"name":"Projects","path":"D:\\Projects"}]`. Folders that no longer exist are skipped until they return.                                              |
| `bloom-dock-max-pinned` | `"0"`–`"12"` | `"0"` | How many pinned apps the dock shows (`0` = all). Extra pins stay pinned and appear while running. |
| `bloom-dock-pinned-revision` | timestamp | — | Internal: bumped by Settings after editing pinned apps so the dock reloads. |

### Notch

| Key                      | Type                             | Default   | Description                                                                                                                    |
| ------------------------ | -------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `bloom-notch-mode`       | `"fixed"` / `"smart"` / `"peek"` | `"fixed"` | Notch (top bar) visibility behavior. Same modes as dock. **peek** shows the notch briefly on media events and notifications.   |
| `bloom-notch-edge-delay` | milliseconds `"0"`–`"2000"`      | `"200"`   | In smart/peek mode, how long the cursor must rest against the top screen edge before the notch peeks. `"0"` reveals instantly. |

### Weather

| Key                              | Type                         | Default     | Description                                                                        |
| -------------------------------- | ---------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `bloom-weather-enabled`          | `"true"` / `"false"`         | `"true"`    | Show weather widget in the notch status bar.                                       |
| `bloom-weather-city`             | string                       | `""`        | Manually set city name for weather. Empty string = auto-detect via IP geolocation. |
| `bloom-weather-lat`              | number string                | (auto)      | Latitude coordinate for weather. Set automatically when a city is selected.        |
| `bloom-weather-lon`              | number string                | (auto)      | Longitude coordinate for weather. Set automatically when a city is selected.       |
| `bloom-weather-cached-temp`      | number string                | (none)      | Cached temperature value shown before next API fetch.                              |
| `bloom-weather-cached-condition` | string                       | (none)      | Cached weather condition text (e.g. "Partly Cloudy").                              |
| `bloom-temp-unit`                | `"celsius"` / `"fahrenheit"` | `"celsius"` | Temperature display unit.                                                          |

### Modules

| Key                         | Type                 | Default  | Description                                                           |
| --------------------------- | -------------------- | -------- | --------------------------------------------------------------------- |
| `bloom-calendar-enabled`    | `"true"` / `"false"` | `"true"` | Enable calendar/timer mode in the notch.                              |
| `bloom-power-mode-enabled`   | `"true"` / `"false"` | `"true"` | Enable power menu mode (shutdown, restart, sleep, lock, switch user). |
| `bloom-wallpaper-mode-enabled` | `"true"` / `"false"` | `"true"` | Enable wallpaper carousel mode in the notch.                           |
| `bloom-wallpaper-folder`     | string path          | `""`      | Custom folder containing wallpapers (empty = default Windows wallpapers). |
| `bloom-music-mode-enabled`  | `"true"` / `"false"` | `"true"` | Enable interactive music media widget.                                |
| `bloom-music-compact-notch` | `"true"` / `"false"` | `"true"` | Show compact music display (visualizer + artwork) in collapsed notch. |
| `bloom-pomodoro-enabled` | `"true"` / `"false"` | `"true"` | Pomodoro panel in the notch cycle. |
| `bloom-tasks-enabled` | `"true"` / `"false"` | `"true"` | Tasks (to-do) panel in the notch cycle. |

### Notch Quick Controls & Audio

| Key                            | Type                 | Default  | Description                                                                              |
| ------------------------------ | -------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `bloom-notch-control-savings`  | `"true"` / `"false"` | `"true"` | Show Energy / Battery Saver button in Notch Control Center.                               |
| `bloom-notch-control-dnd`      | `"true"` / `"false"` | `"true"` | Show Focus / Do Not Disturb button in Notch Control Center.                              |
| `bloom-notch-control-airplane` | `"true"` / `"false"` | `"true"` | Show Flight / Airplane Mode button in Notch Control Center.                              |
| `bloom-notch-control-hotspot`  | `"true"` / `"false"` | `"true"` | Show Mobile Hotspot button in Notch Control Center.                                      |
| `bloom-notch-control-ethernet` | `"true"` / `"false"` | `"true"` | Show Ethernet network button in Notch Control Center.                                    |
| `bloom-notch-audio-indicator`  | `"true"` / `"false"` | `"true"` | Show animated toast pill and status icons when headphones or microphones connect.         |

### Shelf

| Key                   | Type                 | Default   | Description                                                                                                    |
| --------------------- | -------------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| `bloom-shelf-persist` | `"true"` / `"false"` | `"false"` | Keep notch shelf items across restarts. Off = items are cleared when Orbix closes. Max 10 items, newest first. |
| `bloom-clipboard-history` | `"true"` / `"false"` | `"true"` | Clipboard history tab in the shelf (memory only; private copies are skipped). |
| `bloom-shelf-tab` | `"files"` / `"clipboard"` | `"files"` | Last shelf tab shown. |

### Music Appearance

| Key                                | Type                      | Default     | Description                                                                                     |
| ---------------------------------- | ------------------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `bloom-media-layout`               | `"classic"` / `"compact"` | `"classic"` | Expanded player style. **classic** = large album art. **compact** = small thumbnail + controls. |
| `bloom-media-ambience-enabled`     | `"true"` / `"false"`      | `"true"`    | Colored ambient glow behind expanded album art.                                                 |
| `bloom-media-compact-glow-enabled` | `"true"` / `"false"`      | `"true"`    | Glow effect around the collapsed compact thumbnail.                                             |
| `bloom-media-visualizer-enabled`   | `"true"` / `"false"`      | `"true"`    | Audio visualizer bars in music mode. Also accepts `bloom-visualizer-enabled` (legacy alias).    |
| `bloom-media-album-art-enabled`    | `"true"` / `"false"`      | `"true"`    | Show album artwork in the notch music display.                                                  |
| `bloom-lyrics-layout` | `"vertical"` / `"horizontal"` | `"vertical"` | Lyrics below the player or beside it. |

### Overlays

| Key                                | Type                 | Default  | Description                                                              |
| ---------------------------------- | -------------------- | -------- | ------------------------------------------------------------------------ |
| `bloom-volume-overlay-enabled`     | `"true"` / `"false"` | `"true"` | Show Orbix volume HUD when volume changes (replaces native Windows OSD). |
| `bloom-volume-edge-enabled`        | `"true"` / `"false"` | `"true"` | Trigger volume HUD by hovering the left screen edge.                     |
| `bloom-brightness-overlay-enabled` | `"true"` / `"false"` | `"true"` | Show Orbix brightness HUD when brightness changes.                       |
| `bloom-brightness-edge-enabled`    | `"true"` / `"false"` | `"true"` | Trigger brightness HUD by hovering the right screen edge.                |

### Appearance

| Key                      | Type                                             | Default     | Description                                                                                                                                                 |
| ------------------------ | ------------------------------------------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bloom-theme-mode`       | `"dark"` / `"light"` / `"custom"` / `"adaptive"` | `"dark"`    | Theme mode. **dark** = dark translucent. **light** = light translucent. **custom** = user-picked color. **adaptive** = follows Windows system accent color. |
| `bloom-theme-color`      | hex string                                       | `"#007aff"` | Custom theme color (used in `custom` and `adaptive` modes).                                                                                                 |
| `bloom-theme-opacity`    | float string                                     | `"0.80"`    | Global background opacity fallback (0.1 to 1.0).                                                                                                            |
| `bloom-notch-opacity`    | float string                                     | `"0.80"`    | Notch background opacity (0.1 to 1.0). Falls back to `bloom-theme-opacity`.                                                                                 |
| `bloom-dock-opacity`     | float string                                     | `"0.80"`    | Dock background opacity (0.1 to 1.0). Falls back to `bloom-theme-opacity`.                                                                                  |
| `bloom-theme-saturation` | float string                                     | `"0.50"`    | Color saturation for custom/adaptive themes (0.0 to 1.0).                                                                                                   |
| `bloom-theme-brightness` | float string                                     | `"0.15"`    | Background brightness for custom/adaptive themes (0.0 to 1.0).                                                                                              |
| `bloom-corners-enabled`  | `"true"` / `"false"`                             | `"false"`   | Render rounded screen corner overlays on top edges.                                                                                                         |
| `bloom-glass-style`      | `"true"` / `"false"`                             | `"true"`    | Frosted "crystal" background for the notch and dock (blurred wallpaper + tint).                                                                            |
| `bloom-notch-font` | `"inter"` / `"geist"` / `"outfit"` / `"space-grotesk"` / `"sora"` / `"plus-jakarta-sans"` | `"inter"` | Notch typeface (bundled, works offline). |

### Status Widgets

| Key                    | Type        | Default                                    | Description                                                                                                 |
| ---------------------- | ----------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `bloom-status-widgets` | JSON string | `{"left":["weather"],"right":["battery"]}` | Widget layout in collapsed notch. Available: `"weather"`, `"battery"`, `"cpu"`, `"ram"`, `"disk"`, `"net"`. |

Example:

```json
{
	"bloom-status-widgets": "{\"left\":[\"cpu\",\"ram\"],\"right\":[\"battery\",\"net\"]}"
}
```

### System

| Key                            | Type                 | Default   | Description                                                                                                     |
| ------------------------------ | -------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| `bloom-scale`                  | float string         | `"1.0"`   | Global UI scale factor fallback (0.8 to 1.3). Changing this re-registers AppBars to resize screen areas.         |
| `bloom-notch-scale`            | float string         | `"1.0"`   | Notch UI & Font scale factor (0.8 to 1.3). Falls back to `bloom-scale`. Resizes and repositions the Notch bar.   |
| `bloom-dock-scale`             | float string         | `"1.0"`   | Dock UI & Font scale factor (0.8 to 1.3). Falls back to `bloom-scale`. Resizes Dock apps and AppBars.           |
| `bloom-low-battery-threshold`  | integer string       | `"20"`    | Battery percentage that triggers the low-battery alert pulse (5 to 50, step 5).                                 |
| `bloom-auto-update`            | `"true"` / `"false"` | `"false"` | Check for and download updates automatically on startup.                                                        |
| `bloom-show-update-indicator`  | `"true"` / `"false"` | `"true"`  | Show a green dot on the notch when an update is available.                                                      |
| `bloom-announcement-dismissed` | announcement id      | `""`      | ID of the last dismissed in-app announcement (published via `website/public/announcements.json`).               |
| `bloom-time-format-24h`        | `"true"` / `"false"` | `"false"` | Use 24-hour clock format in the notch. When `"false"`, displays 12-hour format with AM/PM.                      |

### Lock Screen

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `bloom-lock-enabled` | `"true"` / `"false"` | `"true"` | Orbix lock screen. Enter or a click outside the widgets hands over to the Windows lock (`LockWorkStation`). "Go Straight to PIN" sets the machine policy `NoLockScreen` (not stored here). |
| `bloom-lock-idle` | minutes string | `"5"` | Show after this long without input; `"0"` = never. Skipped while video or a full-screen app keeps the display on. |
| `bloom-lock-on-lock` | `"true"` / `"false"` | `"true"` | Orbix's Lock buttons show this page first. |
| `bloom-lock-wallpaper` | file path | `""` | Background image; empty = desktop wallpaper. |
| `bloom-lock-font` | font id | `"oswald"` | Clock typeface (lock fonts + notch fonts). |
| `bloom-lock-weight` / `bloom-lock-size` | integer string | `"600"` / `"100"` | Clock weight (variable fonts) and size in percent (60 to 150). |
| `bloom-lock-fusion` | `"true"` / `"false"` | `"true"` | Fuse the clock with the wallpaper using `bloom-lock-style`; off = plain digits. |
| `bloom-lock-style` | `"depth"` / `"glass"` / `"blend"` / `"solid"` | `"depth"` | How the clock meets the wallpaper. Depth draws the wallpaper's subject in front (on-device segmentation). |
| `bloom-lock-color-mode` / `bloom-lock-color` | `"auto"` / `"white"` / `"custom"`, hex | `"auto"`, `"#ffffff"` | Clock color; auto derives it from the wallpaper. |
| `bloom-lock-position` | `"top"` / `"center"` | `"top"` | Clock position. |
| `bloom-lock-w-date`, `-weather`, `-calendar`, `-battery`, `-media`, `-tasks` | `"true"` / `"false"` | on (tasks off) | Lock screen widgets. |

### Lyrics Translation

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `bloom-lyrics-translate` | `"true"` / `"false"` | `"false"` | Show a translation under each lyric line (toggle beside the lyrics button). |
| `bloom-lyrics-translate-to` | language code | `"es"` | Target language: es, en, pt, fr, de, it. |
| `bloom-translate-email` | email | `""` | Optional; sent to MyMemory to raise the free limit from ~5,000 to 50,000 characters a day. |

| `bloom-translate-on-device` | `"true"` / `"false"` | `"false"` | Experimental: try the translator built into WebView2/Edge 148+ first. Gives up after 20 s and uses the engines below for the rest of the session. |

Engines: Microsoft Translator if a key is saved (stored DPAPI-encrypted in `translator_key.bin`, not in this file), otherwise MyMemory. A translation that takes over 60 s is stopped with an error instead of waiting forever.

### Dock Extras & Spotify

| Key | Type | Default | Description |
| --- | --- | --- | --- |
| `bloom-start-icon-spin` | `"true"` / `"false"` | `"true"` | Start icon turns clockwise on hover. |
| `bloom-show-desktop-button` | `"true"` / `"false"` | `"true"` | Slim show-desktop bar at the end of the dock. |
| `bloom-spotify-client-id` | string | `""` | Client ID of the user's Spotify developer app (enables the like button). |

### Internal (Do Not Edit Manually)

| Key                 | Type     | Description                                                                           |
| ------------------- | -------- | ------------------------------------------------------------------------------------- |
| `bloom-first-run`   | sentinel | Set to `"done"` after first launch. Triggers splash screen if absent.                 |
| `bloom-app-version` | string   | Last known app version. If it differs from current, splash screen is shown on update. |

## Event System

Orbix uses two Tauri events for settings synchronization:

### `settings-changed`

- **Emitted by:** `save_setting` command (frontend or backend)
- **Payload:** `{ "key": "bloom-...", "value": ... }`
- **Purpose:** Broadcasts changes made through the Orbix UI to all windows
- **Key format:** Orbix-prefixed keys as-is (e.g. `"bloom-dock-mode"`)

### `settings-external-changed`

- **Emitted by:** File watcher (detects external edits to `settings.json`)
- **Payload:** `{ "key": "bloom-...", "value": ... }` or `{ "key": "bloom-...", "value": null }` for removed keys
- **Purpose:** Broadcasts changes made by external editors (VS Code, notepad, scripts)
- **Key format:** Orbix-prefixed keys as-is
- **Behavior:** Also syncs values to `localStorage` for instant frontend reads

### Flow

```
External editor saves settings.json
    ↓
File watcher detects change (ReadDirectoryChangesW)
    ↓
Diffs against SETTINGS_CACHE
    ↓
Emits settings-external-changed for each changed/removed key
    ↓
useSettingsSync hook updates React state + localStorage
    ↓
useSettingsSync hook updates React state
    ↓
UI re-renders with new values
```

## Example: Changing Dock Mode via Script

```powershell
# PowerShell: switch dock to smart mode
$json = Get-Content "$env:APPDATA\bloom\settings.json" | ConvertFrom-Json
$json.'bloom-dock-mode' = 'smart'
$json | ConvertTo-Json | Set-Content "$env:APPDATA\bloom\settings.json"
```

```python
# Python: disable dock
import json, os
path = os.path.join(os.environ['APPDATA'], 'bloom', 'settings.json')
with open(path) as f: settings = json.load(f)
settings['bloom-dock-enabled'] = 'false'
with open(path, 'w') as f: json.dump(settings, f)
```

## Notes

- All boolean values are strings (`"true"` / `"false"`) for consistency with `localStorage`.
- The `useSettingsSync` hook auto-converts `"true"` / `"false"` strings to booleans.
- `auto-hide` mode values in `bloom-dock-mode` and `bloom-notch-mode` are legacy aliases for `smart` — they are mapped automatically.
- Changing `bloom-scale` triggers AppBar re-registration to adjust reserved screen space.
- Settings → General → Reset to Defaults removes every `bloom-` key from `settings.json` and `localStorage` (except the `bloom-first-run` / `bloom-app-version` lifecycle sentinels), then restarts Orbix. Pinned apps (`pinned_apps.json`) and uploaded icons (`custom_icons/`) are preserved.
- Theme changes (`bloom-theme-*`) are applied by reading all theme values from `localStorage` and calling `applyTheme()` — the theme system depends on all five theme keys being in sync.

### Full-screen Music Mode

Open **Music** in Settings or the expand button in either notch player. Escape closes customization first, then the music window. The gear button opens all music settings. The seek bar below the song metadata supports pointer and keyboard seeking when the media player allows it.

| Key | Default | Values |
| --- | --- | --- |
| `bloom-room-scene` | `focus` | `focus`, `album`, `impulse`, `cinema`, `constellation`, `reading`, `karaoke` |
| `bloom-room-font` | `modern` | `modern` (Inter), `editorial` (Playfair Display), `condensed` (Oswald), `sora`, `outfit`, `space-grotesk`, `unbounded` |
| `bloom-room-size` | `100` | Lyric size from 70 to 150 percent |
| `bloom-room-blur` | `18` | Album backdrop blur from 0 to 48 pixels |
| `bloom-room-motion` | `liquid` | `liquid`, `aurora`, `still`, `drift`, `breathe`, `fluid`, `orbit` |
| `bloom-room-speed` | `100` | Background speed, 25–200% |
| `bloom-room-weight` | `800` | Font weight, 400–900 subject to the selected font |
| `bloom-room-transition` | `rise` | `rise`, `fade`, `slide`, `zoom`, `focus`, `sweep`, `depth`, `momentum`, `none` |
| `bloom-room-border` | `wave` | `wave`, `twin`, `comet`, `dots`, `outline` |
| `bloom-room-light` | `soft` | `soft`, `neon`, `spot`, `none` |
| `bloom-room-lightPower` | `70` | Lyric lighting intensity, 0–100% |
| `bloom-room-hd` | `true` | Look up HD art using song metadata. Disable to use Windows artwork only. |
| `bloom-room-ambientMotion` | `on` | `on`, `system`, `off` |
| `bloom-room-edge` | `true` | Perimeter and notch outline |

Word Focus places the sung word between the preceding and upcoming words. Constellation lights a star for each sung word. Both use word timestamps when available and estimate timing within line-only lyrics. The room's Customize button changes the same settings in place.

| Key | Default | Values |
| --- | --- | --- |
| `bloom-room-lap` | `6` | Seconds per trip around the screen and notch, 2–16 |
| `bloom-room-glow` | `85` | Wave intensity, 10–100% |
| `bloom-room-beat` | `true` | Modulate glow with playback bass |
| `bloom-room-tint` | `white` | Lyric highlight from `album`, `white`, or `custom` |
| `bloom-room-color` | `#a9c2ff` | Custom lyric highlight in hex |
| `bloom-room-clock` | `serif` | `serif`, `classic`, `rounded`, `light`, `mono`, `modern`, `tall`, `hidden` |
| `bloom-room-clockSize` | `100` | Clock size, 65–145% |
| `bloom-room-glass` | `frosted` | Player finish, `frosted`, `liquid`, or `dark` |
| `bloom-room-opacity` | `65` | Player card opacity, 0–100% |
| `bloom-room-playerSize` | `100` | Player size, 75–135% |
| `bloom-room-record` | `false` | Display album art as a rotating record during playback |
| `bloom-room-edgeTint` | `white` | Perimeter light color from `white`, `album`, or `custom` |
| `bloom-room-edgeColor` | `#ffffff` | Custom perimeter color in hex |
| `bloom-room-translate` | `false` | Show line translations across the lyric views using the existing translation provider |
| `bloom-room-language` | `es` | Translation target, `es`, `en`, `pt`, `fr`, `de`, `it` |
| `bloom-room-offset` | `0` | Lyric timing adjustment from -3000 to 3000 ms. Positive values show lyrics earlier. |

Word Focus uses white bold sans-serif lettering with continuous word transitions.
Karaoke uses a continuous timed word fill. Timing adjustments apply to every lyric view.
The liquid and aurora backgrounds combine the album artwork with blue, violet, magenta and warm ambient light.

With the gear closed, press **D** for the silent 29-second demo, **P** for frame rate and memory, **M** for the mini player and **1–7** for Album Karaoke, Word Focus, Constellation, Impulse, Cinema, Reading and Karaoke. **E** toggles the edge, **R** motion, **T** translation and **L** cycles target languages. **+** and **-** shift the lyrics by 100 ms. From the gear you can import a synchronized LRC file up to 512 KiB for the current track. The source indicator distinguishes estimated and word-level timing.
