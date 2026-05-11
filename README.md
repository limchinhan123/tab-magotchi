# Tab-magotchi

Tab-magotchi is a Chrome extension pet that reacts to tab clutter and rewards cleanup. Opening tabs can stress the pet; closing stale tabs gives it a visible little celebration.

![Tab-magotchi interaction](docs/assets/tab-magotchi-interaction.gif)

## How It Works

- Click the Chrome extension button to open Tab-magotchi.
- It counts tabs across Chrome windows.
- It suggests resting tabs using title, domain, favicon, and inactivity age.
- Closing a tab triggers the pet reward animation, confetti, care points, and an 8-second undo.
- Sound is optional and off by default.

Tab-magotchi does **not** take over every new tab. It opens only when the user clicks the toolbar button.

## Pet States

![Pet state reference](docs/assets/pet-state-reference.png)

The pet uses frame-based animation, with separate motion rows for idle, stress, cleaning reward, and recovery.

## Local Development

```bash
npm install
npm run dev
```

Preview the app at:

```text
http://127.0.0.1:5173
```

## Build The Extension

```bash
npm run build
```

Then install the extension manually:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the generated `dist/` folder.
5. Click the Tab-magotchi toolbar button.

## Tech Stack

- Chrome Manifest V3
- React
- Vite
- TypeScript
- `chrome.tabs`
- `chrome.storage.local`

## Current MVP Notes

- Minimum permissions: `tabs`, `storage`.
- No backend.
- No page screenshots.
- Undo reopens the closed tab URL instead of using broader session restore permissions.
