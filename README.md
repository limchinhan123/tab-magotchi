<div align="center">
  <h1>Tab-magotchi 🍄</h1>

  **A Chrome extension pet that reacts to tab clutter and rewards cleanup.**

  [![React](https://img.shields.io/badge/React-18-blue?logo=react)](https://react.dev/)
  [![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)](https://vitejs.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)](https://www.typescriptlang.org/)
  [![Chrome Extension](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4?logo=google-chrome)](https://developer.chrome.com/docs/extensions/mv3/)
</div>

---

## 📖 Overview

**Tab-magotchi** is a delightful, interactive Chrome extension designed to help you manage browser tab anxiety. Instead of aggressively blocking tabs or using guilt-driven productivity tactics, Tab-magotchi introduces a virtual mushroom pet whose mood directly reflects the state of your browser. 

Too many stale tabs? Your pet gets stressed and exhausted. Clean them up? Your pet celebrates, earning you care points and streaks. It acts as a gentle, emotional anchor for digital hygiene. Crucially, Tab-magotchi is strictly opt-in—it does **not** hijack every new tab page. It only opens when you click the extension toolbar button, keeping you in control.

## 📸 See It In Action

<div align="center">
  <img src="docs/assets/tab-magotchi-demo.gif" alt="Tab-magotchi interaction demo showing the pet reacting to closed tabs" width="100%" />
  <p><em>The Tab-magotchi interface — closing stale tabs triggers a reward animation, confetti burst, and an 8-second undo option.</em></p>
</div>

<br/>

<div align="center">
  <img src="docs/assets/pet-state-reference.png" alt="Pet state reference showing Idle, Stress, Cleaning Reward, and Recovery states" width="100%" />
  <p><em>The four primary emotional states of the mushroom pet, driven by your tab count and the age of your resting tabs.</em></p>
</div>

---

## ✨ Key Features

- **Emotional Tab Scoring:** The pet's mood (Happy, Calm, Stressed, Exhausted) is dynamically calculated based on total tab count and the "staleness" of inactive tabs (Fresh, Soft, Stale, Ancient).
- **Interactive Cleanup:** The extension suggests which tabs to close first, prioritizing the oldest, most ancient tabs. 
- **Reward Animations:** Closing a tab triggers a custom frame-based sprite animation, complete with confetti bursts and care points.
- **Forgiving Undo:** Accidentally closed something important? A snackbar offers an 8-second undo window to instantly reopen the tab without needing broad session-restore permissions.
- **Opt-in Audio:** Optional, satisfying chime sound effects for streaks and cleanups (disabled by default).
- **Privacy First:** The extension operates entirely locally. It uses the `chrome.tabs` API to read titles and favicons, but does **not** capture screenshots, track browsing history, or send any data to a backend server.

## 🛠️ Tech Stack

- **Framework:** React 18 with Vite for lightning-fast HMR during development.
- **Language:** Strict TypeScript.
- **Extension API:** Chrome Manifest V3 (`chrome.tabs` and `chrome.storage.local`).
- **Animation:** Custom CSS-driven sprite sheet animations for the pet frames.

## 🚀 Installation (Sideloading)

Tab-magotchi is currently not published on the Chrome Web Store. To install and use it right now, you can easily sideload it in developer mode.

### 1. Build the Extension
First, clone the repository and build the production assets:
```bash
git clone https://github.com/limchinhan123/tab-magotchi.git
cd tab-magotchi
npm install
npm run build
```
This will generate a `dist/` folder containing the compiled extension.

### 2. Load into Chrome
1. Open Google Chrome and navigate to `chrome://extensions`.
2. In the top right corner, toggle **Developer mode** to **ON**.
3. In the top left corner, click the **Load unpacked** button.
4. Select the `dist/` folder you just generated inside the `tab-magotchi` directory.
5. The extension is now installed! Pin the Tab-magotchi mushroom icon to your toolbar and click it to check on your pet.

## 💻 Local UI Development

If you want to work on the UI without constantly reloading the extension in Chrome, you can run the app as a standard local web page. It uses a mocked state (`mockState.ts`) when the Chrome extension APIs are not detected.

```bash
npm run dev
```
Preview the app at: `http://127.0.0.1:5173`

## 🤝 Contributing

Contributions are welcome! Whether it's adding new pet animations, refining the scoring algorithm in `scoring.ts`, or improving the CSS sprite logic, feel free to fork and open a Pull Request.

## 📄 License

This project is licensed under the MIT License.
