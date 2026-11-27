# Dolus

Dolus is a local document search app for finding term-and-definition pairs in study notes and presentation materials. Add up to four TXT, DOCX, PDF, or PPTX files, enter a search term, and review ranked matches grouped by document.

All document text is processed in the browser. Dolus does not upload files to a server.

## Features

- Search across up to four documents at once
- Drag-and-drop or file picker uploads
- Supports TXT, DOCX, PDF, and PPTX files
- Ranks matches as:
  - **Exact**: the term or definition is exactly the search phrase
  - **Partial**: the search phrase appears within the term or definition
  - **Word-form**: matching words share a semantic or stemmed word form
- Displays PDF page references for structured matches
- Paginates results with **Show more** and **Show all** controls
- Works as an installable PWA after its assets have been cached
- Includes light and dark themes
- Provides a demo privacy call screen and a clear-cache action

Legacy `.ppt` files are not supported. Convert them to `.pptx` before uploading.

## Tech stack

- React 19
- TypeScript
- Vite 8
- Tailwind CSS 4
- Radix UI / Base UI components
- Lucide icons
- PDF.js for PDF text extraction
- Mammoth for DOCX text extraction
- `fflate` for PPTX ZIP processing
- Vite PWA / Workbox for offline support

## Getting started

### Prerequisites

- Node.js and npm
- A recent Node.js LTS release is recommended

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

Open the local URL shown by Vite in your terminal.

### Production build

```bash
npm run build
```

The build output is written to `dist/`.

### Preview the production build

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

## Search format

Dolus extracts term-definition pairs with format-aware parsers:

- TXT: colon, dash, arrow, and adjacent-line patterns
- DOCX: glossary-style text paragraphs
- PDF: headings and structured text with page references
- PPTX: text extracted from slides

Example TXT formats:

```text
Photosynthesis: The process by which plants convert light into energy.

Atom
- The basic unit of a chemical element.

Mitosis
→ A type of cell division.
```

Results are ranked by relevance and limited to 30 pairs per document.

## Offline behavior

The app uses a service worker to cache its compiled assets after the first visit while online. Once cached, it can load without a network connection. Browser cache data can be cleared with the **Clear cache** button in the header.

## Project structure

```text
src/
  App.tsx                 Main application flow and document search state
  components/             Upload, results, header, privacy, and UI components
  hooks/                  Theme hook
  lib/
    extractText.ts        Dispatches text extraction by file type
    fileTypes.ts          File type detection and validation
    searchMatches.ts      Shared search result types
    termPairs/            Format parsers and match ranking
    uploadSlots.ts        Four-slot upload management
  main.tsx                React entry point
  index.css               Global and Tailwind styles
public/                   PWA icons and static assets
vite.config.ts            Vite, alias, Tailwind, and PWA configuration
```

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create a production build |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production build locally |
