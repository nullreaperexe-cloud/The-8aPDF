<div align="center">

<a href="https://8apdf.me"><img src="./assets/brand-wordmark.webp" alt="8aPDF" width="340" /></a>

# The school day, without the chaos.

**One place for your PDFs. Your updates. Your next move.**

[![Launch 8aPDF](https://img.shields.io/badge/OPEN%20THE%20WORKSPACE-8apdf.me-7857ff?style=for-the-badge&logo=googlechrome&logoColor=white&labelColor=101019)](https://8apdf.me/)
[![Source](https://img.shields.io/badge/EXPLORE-SOURCE-14141e?style=for-the-badge&logo=github)](https://github.com/nullreaperexe-cloud/The-8aPDF)

[PDF Library](https://8apdf.me/pdfs) · [Announcements](https://8apdf.me/announcements) · [Timetable](https://8apdf.me/school-calendar) · [AI Finder](https://8apdf.me/chatbot)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-101019?style=flat-square&logo=supabase)
![Vercel](https://img.shields.io/badge/Vercel-101019?style=flat-square&logo=vercel)
![PWA](https://img.shields.io/badge/Installable-PWA-7957ff?style=flat-square)

</div>

---

## 01 / A different kind of study space

A school day shouldn't begin with a hunt through messages, forgotten attachments and unnamed downloads. **8aPDF** turns scattered school information into a single, searchable workspace.

Built from a student's perspective, it puts the next useful action within reach: open the right chapter, check the latest announcement, prepare for a test, or find the next class.

The new visual identity pairs an animated blue-violet aura with a near-black interface, restrained typography, soft card motion and a neon anime emblem. The design is intended to make the experience feel focused rather than crowded.

<div align="center">
  <a href="https://8apdf.me/"><img src="https://d2ol7oe51mr4n9.cloudfront.net/user_3CZYkli0TzOZNClTn6i3k8b4sCK/a1c81e4a-80f3-4ba5-a56a-e9c90f31e04d.png" alt="Actual 8aPDF homepage: neon aura, navigation, study search, library and announcement links" width="100%" /></a>
  <br />
  <sub>FIG. 01 — The entrance to 8aPDF. Actual desktop interface, captured December 2026.</sub>
</div>

## 02 / From searching to studying

<div align="center">
  <a href="https://8apdf.me/pdfs"><img src="https://d2ol7oe51mr4n9.cloudfront.net/user_3CZYkli0TzOZNClTn6i3k8b4sCK/4e349c14-7168-4722-b170-fc483c05bd4b.png" alt="Actual 8aPDF PDF library: term filters, newest-first sorting, subject badges, previews, downloads, sharing and AI summaries" width="100%" /></a>
  <br />
  <sub>FIG. 02 — The PDF library. Actual desktop interface, captured December 2026.</sub>
</div>

The library is designed around a straightforward workflow: **find → preview → study**. Search by title or subject, filter by term, browse the newest materials first, and keep useful files close at hand. The screenshots are real product captures, not concept mockups; the live catalogue changes over time.

| Discover | Organize | Learn |
| :-- | :-- | :-- |
| Search school PDFs | Bookmark materials | Preview documents |
| Filter by term and subject | Browse latest notices | Download individual PDFs |
| Identify relevant test papers | Review upcoming tests | Summarize readable PDFs |
| Open teacher announcements | Follow the school calendar | Ask the AI study assistant |

## 03 / The workspace

| Feature | What it brings to the school day |
| :-- | :-- |
| **PDF Library** | Subject-wise study materials, term filters, newest-first browsing, previews, downloads, bookmarks and sharing. |
| **Announcements** | Published teacher notices, assignments and school updates with available attachments. |
| **PDF Explorer** | Find relevant files and select documents for ZIP downloads within supported limits. |
| **AI PDF Finder** | Search school resources and use optional AI-assisted questions, problem solving and PDF summaries. |
| **Tests & Tasks** | Review test references and manage personal study to-dos. |
| **Calendar & Timetable** | Follow school dates, holidays and the rotating timetable. |
| **Friends Chat** | Rooms and conversations with supported messaging, replies, reactions and attachments. |
| **Settings** | Device-local workspace preferences and performance controls. |
| **Installable web app** | A standalone experience on supported Android, iOS and desktop browsers. |
| **Admin Command Center** | Authenticated management of published PDFs, announcements, storage, duplicates and short links. |

AI-assisted answers and inferred dates should be verified against original school resources. Feature availability depends on the configured services and browser capabilities.

## 04 / A brand that follows you

<div align="center">
  <img src="./assets/app-icon-512.png" alt="Official neon anime 8aPDF application icon" width="140" />
  <br /><br />
  <strong>Same identity. Every screen.</strong>
  <br />
  <sub>Browser favicon · Android install icon · Apple Home Screen · Desktop PWA</sub>
</div>

8aPDF uses a web app manifest, platform-specific icon sizes, maskable Android icons and an Apple touch icon. Install it from a supported browser: use the install option on Android or desktop, or Add to Home Screen on iPhone and iPad. It is a progressive web app, not a separately distributed native APK or App Store application.

## 05 / Under the surface

The main workspace is static-first: HTML, CSS and modular JavaScript, with serverless endpoints and a connected data layer.

| Layer | Implementation |
| :-- | :-- |
| Interface | HTML5, CSS3, JavaScript and ES modules |
| Visual experience | Dark UI, animated aura, responsive layouts |
| Deployment | Vercel and serverless API routes |
| Catalogue and management | Supabase PostgreSQL, Auth, Storage, Edge Functions and RLS |
| Study assistance | Local catalogue retrieval and configured AI providers |
| Documents | PDF.js extraction where supported, PDF preview and download tooling |
| Web app | Web App Manifest, platform icons and service worker |

```text
The-8aPDF/
├── index.html              # Main student workspace
├── features/               # Modular workspace UI and features
├── chat/                   # Friends Chat
├── admin/                  # Admin Command Center
├── api/                    # Vercel serverless endpoints
├── supabase/               # Backend functions and migrations
├── shared/                 # Shared PDF and school utilities
├── assets/                 # Artwork, icons and README screenshots
├── tests/                  # Automated checks
├── docs/                   # Implementation notes
├── sw.js                   # Service worker
├── manifest.webmanifest     # Installable app configuration
└── vercel.json             # Routes and deployment headers
```

### Public catalogue API

| Endpoint | Purpose |
| :-- | :-- |
| [GET /api/materials](https://8apdf.me/api/materials) | Published PDF catalogue |
| [GET /api/announcements](https://8apdf.me/api/announcements) | Published teacher notices |

Published catalogue reads are separate from protected admin writes. The available JSON records are paginated; administrative operations require appropriate authentication and permissions.

## 06 / Run it locally

```bash
git clone https://github.com/nullreaperexe-cloud/The-8aPDF.git
cd The-8aPDF
npm ci
npx vercel dev
```

The frontend can be inspected locally, but live catalogue access, AI responses, chat and authenticated administration depend on configured external services. Store private credentials in server-side environment variables or backend secret stores, never in Git or client-side scripts.

```bash
npm test
npm run test:admin
npm run build:admin
```

These are available project commands, not a claim that every current test passes.

**Implementation notes:** [Admin Command Center](./docs/ADMIN_COMMAND_CENTER.md) · [AI Finder setup](./docs/AI_FINDER_GROQ_SETUP.md) · [Supabase](./supabase/README.md) · [Short links](./SHORT_LINKS_MIGRATION.md)

## 07 / Designed with responsibility

- School notices and original PDFs remain the source of truth.
- Personal preferences and some task state are browser-local.
- AI features depend on provider availability and readable source content.
- Protected admin operations require backend authorization, not just a visible interface lock.
- Respect the distribution permissions of the original school materials.

---

<div align="center">
  <img src="./assets/app-icon-192.png" alt="8aPDF neon emblem" width="60" />
  
  ### Everything you need. One place to study.

  **Less searching. More learning.**

  [**Launch 8aPDF ↗**](https://8apdf.me/) · [Report an issue](https://github.com/nullreaperexe-cloud/The-8aPDF/issues)

  <sub>THE-8APDF / BUILT FOR THE SCHOOL DAY</sub>
</div>
