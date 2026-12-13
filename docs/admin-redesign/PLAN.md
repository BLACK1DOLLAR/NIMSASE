# NiMSA SE Admin Redesign — Plan

Goal: an admin anyone on the ICT team can use on first sight, with no instructions.
Every upload type lives in a "folder", every action is one obvious button, and the
same layout works on a laptop and a phone.

The four references and what we take from each:

| Reference | What we borrow |
|---|---|
| **Floe** (folders + workflow cards) | Pastel folder cards with a tab, item counts and thumbnails; image-topped item cards; filter pills; search box with a shortcut hint; "Favourites" list in the sidebar |
| **Donezo** (green dashboard) | Light grey canvas with large rounded white panels; one dark-green "hero" stat card beside plain ones; arrow buttons on cards; pill buttons; small list widgets. Its green already matches the NiMSA brand. |
| **Dark pill nav** | The mobile navigation: a floating dark pill fixed to the bottom of the screen |
| **Medical app** | The collapsed desktop sidebar: a dark icon rail with a "bubble" notch on the active item, plus a round accent "+" button for creating things; pastel category tiles |

---

## 1. Information architecture

### Sidebar (desktop)
```
[logo] NiMSA SE                        [collapse]
──────────────────────────
  Home
  Library            ← all folders
  Inbox / Activity   (optional, later)
──────────────────────────
  LIBRARY
  ▸ Events              9
  ▸ News               21
  ▸ Bulletins          14     (the magazine, "The Pulse")
  ▸ Executives         24     (Coordinator, REC, School Presidents, Committees, Past RCs)
  ▸ Gallery            58
  ▸ Member Schools     13
  ▸ Acknowledgement     6     (ICT Director, Web Dev, Collaborators)
──────────────────────────
  MANAGE
  Users               312
  Site Settings              (contacts, socials, resource links, hero & watermark)
──────────────────────────
  PINNED  (Floe "Favourites": the admin's 3–4 most used folders, star to pin)
──────────────────────────
  [avatar] Name · Admin       [theme] [log out]
```
The sidebar collapses to a 72px **dark icon rail** (medical reference) with tooltips. The
choice is remembered in localStorage.

### Mobile (< 768px)
- Slim top bar: logo, search icon, avatar.
- **Floating dark pill nav** at the bottom (pill reference): `Home · Library · [ + ] · Users · More`.
  - `+` is the round accent button. It opens a bottom sheet asking "What are you adding?"
    with one tile per folder.
  - `More` opens a bottom sheet with Settings, Change password, View site, Log out and the theme toggle.
- Folders become a 2-up grid. Item cards become a single column. Forms open as full-height sheets.

### Folders = upload collections
| Folder | Model | Card shows | Filters |
|---|---|---|---|
| Events | Event | image, title, date, type, status | type, upcoming/past |
| News | News | image, title, date, category, featured | category, featured |
| Bulletins | Bulletin | cover, issue, month/year, featured | year |
| Executives | Executive | photo, name, position, school | category (5) |
| Gallery | Gallery | photo, caption | category (6) |
| Member Schools | Institution | acronym badge, name, state, quota | state, type |
| Acknowledgement | Collaborator + director/webdev settings | photo, name, role | — |

Each folder card shows: a pastel tint per folder, the name, the item count, up to 3 thumbnails of
the latest uploads (in place of Floe's avatars), "updated 2 days ago", and a ⋯ menu (Open, Add new, Pin).

---

## 2. Screens

1. **Home**
   - Greeting and date. Primary "+ Add new" button, plus a secondary "View site" button.
   - Stat row: one dark-green hero card ("Total uploads", with change this month) and 3 plain
     cards (Upcoming events, Executives, Registered users). Each has an ↗ button that opens
     the matching folder.
   - Library row: the folder cards, with "See all" linking to Library.
   - Two-column widgets:
     - **Recent uploads**: image cards across every folder.
     - **Needs attention**: auto-detected chores. Examples: an event whose date has passed but is
       still marked upcoming, executives without a photo, a bulletin without a cover, no featured
       bulletin. Each row has a one-tap fix link. This is how the admin "explains itself".
   - Recent registrations list, and a link to the full Users page.
2. **Library**: every folder in a grid, with search and filter pills.
3. **Folder view**, the same template for every collection:
   - Header: breadcrumb `Library / Events`, the count, search, filter pills, a grid/list toggle
     and "+ New event".
   - Items as Floe image cards (grid) or compact rows (list). Each card has ⋯ → Edit / Duplicate / Delete.
   - Empty state: an illustration-free icon tile, "No events yet", and a "+ Add your first event" button.
   - Executives keep drag-to-reorder, behind an explicit "Reorder" mode.
4. **Create / edit drawer**:
   - A right slide-over on desktop and a full sheet on mobile.
   - Plain-language labels, with helper text only where needed.
   - An image dropzone with a live preview.
   - Sticky footer: Cancel and Save.
5. **Users**: a table on desktop and cards on mobile. Role toggle and delete live behind a ⋯ menu,
   with a confirm step.
6. **Site Settings**: tabs for Contact & socials, Resource links, Hero & watermark, and Account.

---

## 3. Visual system

- **Font: Inter** for everything in the admin. It's already loaded by the site, so there's no
  extra request. Fraunces stays on the public site only. Weights 400/500/600, with
  `font-variant-numeric: tabular-nums` for numbers. Sizes: 13 / 14 (base) / 16 / 20 / 28 / 36.
- **Canvas** `#F3F4F1`, **panels** white with a 24px radius, **cards** with a 18px radius,
  **controls** with a 12px radius, and **pills** fully rounded.
- **Brand**:
  - Green `#0F5132`, with the hero gradient `#0F5132 → #1E7A4C`.
  - Gold `#C9A84C` is used sparingly (active marker, featured badge).
  - Ink `#111611`, muted `#6B7468`, border `#E4E7E1`.
- **Folder tints**:

  | Folder | Fill | Ink |
  |---|---|---|
  | Events | `#E9F5EE` | `#1E7A4C` |
  | News | `#EAF1FB` | `#2D5BA8` |
  | Bulletins | `#FBF1DE` | `#9A6B14` |
  | Executives | `#F1ECFB` | `#6A4BB0` |
  | Gallery | `#FDECEF` | `#B2405A` |
  | Schools | `#E8F6F6` | `#1F7A7A` |
  | Acknowledgement | `#F4F4F2` | `#4A4F48` |

- **Dark mode**: the existing `data-theme="dark"` switch. Canvas `#0B110D`, panels `#121A14`,
  and the tints become 14% mixes over the panel colour.
- **Motion**: 150–200ms ease-out on hover, a drawer slide of 250ms, and `prefers-reduced-motion` respected.
- **Icons**: a single stroke icon set (Lucide, inline SVG, 1.75 stroke). **No emoji.**

---

## 4. Build phases and who does what (orchestrator grading)

| # | Task | Grade | Owner |
|---|---|---|---|
| 0 | **Storyboard**: clickable HTML mock of Home, Folder view, Drawer and Mobile, in both themes, for your go-ahead | G4 | Claude |
| 1 | Design tokens + new `admin.css` (split from `style.css`), Inter, light/dark | G4 | Claude |
| 2 | App shell: desktop sidebar + collapsed rail, mobile top bar + pill nav + sheets, `layout-top/bottom.ejs` | G4 | Claude |
| 3 | Backend: `GET /admin` returns folder counts, latest 3 thumbnails per folder and "needs attention" items; add **edit routes** for Events, News, Bulletins and Gallery (today they only have create and delete) | G3 | agy |
| 4 | Home dashboard view | G4 | Claude |
| 5 | Folder-view template + drawer component (shared partials) | G4 | Claude |
| 6 | Apply the folder template to the 7 collections, following the DOM contract from #5 | G3 | agy (one brief per 2–3 folders, in parallel) |
| 7 | Users + Settings pages in the new shell | G2/G3 | opencode / agy |
| 8 | Responsive + dark-mode QA screenshots at 390, 768, 1280 and 1440, plus fixes | G4 | Claude |
| 9 | Commit to a branch and push. You merge. | G1 | Claude |

**Rules that stay fixed:**
- Every existing route, form `action`, `method`, field `name` and file-input name stays as it is,
  so the backend keeps working.
- No new frontend framework: EJS + plain CSS + vanilla JS.
- The public React site is not touched.

---

## 5. Definition of done
- A new admin can add an event, edit an executive and feature a bulletin without being told how.
- Every page works at 390px wide with no horizontal scroll, and passes in both themes.
- Keyboard: Tab order is logical, the drawer traps focus, Esc closes drawers and sheets, and focus
  rings are visible.
- No emoji, no hard-coded colours outside the token file, and AA contrast.
