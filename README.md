# 🎞️ PolaroidMaker — Darkroom Studio

A retro instant-photography web app. Upload any photo and turn it into beautiful polaroids with authentic film effects.

## Features

- **6 film filters** — Original, Kodachrome, Noir, Golden Hour, Cool Mist, Faded
- **3 layouts** — Single, Strip × 2, Strip × 4
- **6 frame colors** — Classic White, Aged Cream, Onyx Black, Dusty Pink, Forest Green, Navy Mist
- **Film grain, light leaks, vignette** — all toggleable
- **Drag-to-reposition** — drag inside each photo to adjust crop; scroll to zoom
- **Captions** — handwritten-style font in the bottom strip
- **Frame tilt** — subtle authentic randomness, reshuffleable
- **High-res export** — 3× pixel density, print-ready at ~4×5"

---

## Run Locally

### Option 1 — Just open the file
```
open index.html
```
> ⚠️ Some browsers block local file access for `html2canvas`. Use Option 2 for best results.

### Option 2 — Local dev server (recommended)
Requires Node.js installed.

```bash
npx serve .
```

Then visit: **http://localhost:3000**

Or with Python:
```bash
python3 -m http.server 8080
```
Then visit: **http://localhost:8080**

---

## Deploy to Vercel

1. Install Vercel CLI (one-time):
```bash
npm install -g vercel
```

2. From this project folder:
```bash
vercel
```

3. Follow the prompts — select "No framework", keep defaults.

4. Your app will be live at a `*.vercel.app` URL instantly.

### Re-deploy after changes:
```bash
vercel --prod
```

---

## Project Structure

```
polaroid-maker/
├── index.html    — App markup + layout
├── style.css     — Full retro darkroom styling
├── app.js        — All logic: filters, crop, export
└── README.md     — This file
```

No build step. No dependencies. No backend. Pure HTML/CSS/JS.

---

Made with ♥ in the darkroom.
