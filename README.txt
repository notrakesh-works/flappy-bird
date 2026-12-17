# Flappy Bird build tool

## Folder layout

Keep this beside your `src` folder:

```text
your-project/
├─ src/
│  ├─ index.html
│  ├─ css/
│  │  └─ style.css
│  ├─ js/
│  │  └─ game.js
│  └─ assets/
├─ build-min.js
└─ package.json
```

## First-time setup (Windows CMD)

Open CMD in the project folder and run:

```bat
npm install
```

## Build whenever you change source files

```bat
npm run build
```

Or run directly:

```bat
node build-min.js
```

The script deletes and recreates `dist/`, then:
- Minifies HTML.
- Minifies CSS and gives each CSS file a content-hashed filename, such as `style.a1b2c3d4.min.css`.
- Obfuscates JavaScript and writes it as `.obf.js`.
- Copies images, audio, fonts, and other static assets.
- Rewrites local CSS and JavaScript references in HTML.

## Vercel

Set the Vercel Output Directory to:

```text
dist
```

Build locally, then commit and push the updated `dist/` folder to GitHub. If Vercel should not run a build itself, leave the Build Command empty (or configure it according to your deployment workflow).

## Important

- Put all source HTML/CSS/JS and referenced assets inside `src/`.
- Use relative paths in HTML, for example `css/style.css` and `js/game.js`.
- The tool processes local external CSS and JS files referenced from HTML.
- CSS filename hashing is cache-busting, not encryption. JavaScript obfuscation only raises the effort needed to read code; it does not make browser code secret.
- Keep API keys and secrets on a server, never in frontend files.
