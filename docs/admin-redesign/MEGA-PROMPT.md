# Mega prompt — NiMSA SE admin redesign

Paste everything inside the block into the AI coding agent, working in the repo root.

```text
ROLE
You are a senior product designer-engineer. Redesign the admin dashboard of the NiMSA South East
Region website (Express + EJS + MongoDB) so a first-time admin can use it with zero explanation.
Ship production-quality, responsive, accessible UI in both light and dark themes.

STACK + HARD CONSTRAINTS (do not break these)
- Server-rendered EJS in views/admin/*.ejs, shared layout views/admin/layout-top.ejs and
  layout-bottom.ejs, routes in routes/admin.js, models in models/*.js, styles in public/css/,
  client JS in public/js/. No new framework, no build step for the admin: plain CSS + vanilla JS.
- Keep EVERY existing route path, form action, method, input name, and file-input name
  (multer reads them, e.g. imageFile). Changing markup is fine; changing contracts is not.
- Theme: <html data-theme="light|dark"> is set before paint by views/partials/theme-head.ejs and
  stored in localStorage key "theme" (shared with the public site). Keep that mechanism.
- Do not touch the public React site in web/.
- No emoji anywhere in the UI. Icons are inline SVG from one stroke set (Lucide style, 1.75 stroke).
- Put all colours in CSS custom properties in a new public/css/admin.css (loaded only by admin
  layouts). No hard-coded colours in templates.

DESIGN REFERENCES (blend them, do not copy any one)
1. "Floe" workflow app: pastel FOLDER cards with a tab shape, item count, small round thumbnails,
   a ⋯ menu; image-topped item cards; filter pills ("Status: All ⌄"); search with a shortcut hint;
   a "Favourites" list in the sidebar.
2. "Donezo" green dashboard: light grey canvas, big rounded white panels, one dark-green gradient
   HERO stat card next to plain white stat cards, round ↗ buttons on cards, pill buttons, compact
   list widgets.
3. Dark pill navigation bar: a floating rounded dark pill with text links, used for MOBILE nav.
4. Medical app: a dark vertical icon RAIL with a curved "bubble" notch behind the active item and a
   round accent "+" button, used as the COLLAPSED desktop sidebar; pastel category tiles.

VISUAL SYSTEM
- Font: Inter (already loaded via Google Fonts in style.css) for all admin text; weights 400/500/600;
  numbers use tabular-nums. Type scale 13/14(base)/16/20/28/36px. Line-height 1.5 body, 1.2 headings.
- Light tokens: --canvas #F3F4F1; --panel #FFFFFF; --ink #111611; --muted #6B7468;
  --border #E4E7E1; --brand #0F5132; --brand-2 #1E7A4C; --gold #C9A84C; --danger #C2413B.
- Dark tokens: --canvas #0B110D; --panel #121A14; --ink #EEF3EC; --muted #93A891;
  --border #223024; --brand #2E9A62; --brand-2 #1E7A4C; tints = color-mix(14% tint, panel).
- Radii: panel 24px, card 18px, control 12px, pill 999px. Shadows soft and layered, minimal in dark.
- Folder tints (fill / ink): Events #E9F5EE/#1E7A4C, News #EAF1FB/#2D5BA8, Bulletins #FBF1DE/#9A6B14,
  Executives #F1ECFB/#6A4BB0, Gallery #FDECEF/#B2405A, Member Schools #E8F6F6/#1F7A7A,
  Acknowledgement #F4F4F2/#4A4F48.
- Motion: 150–200ms ease-out hovers, drawer 250ms slide, sheets slide up; honour
  prefers-reduced-motion. Visible focus ring: 2px --brand-2 + 2px offset.

INFORMATION ARCHITECTURE
Desktop sidebar (≥1024px, 264px, white panel, rounded, inset from the canvas edge):
  logo + "NiMSA SE · Admin" + collapse button
  Home · Library
  LIBRARY: Events, News, Bulletins, Executives, Gallery, Member Schools, Acknowledgement
           (each with icon + live count badge)
  MANAGE: Users, Site Settings
  PINNED: up to 4 folders the admin starred (localStorage), with their tint swatch
  footer: avatar, name, role · theme toggle · log out
  Collapsed state (remember in localStorage) = 72px dark rail (#0F1A13) with icons, tooltips,
  and a bubble notch behind the active icon; a round gold "+" sits near the top.
Tablet (768–1023px): collapsed rail by default.
Mobile (<768px): slim top bar (logo, search icon, avatar) + FLOATING DARK PILL NAV fixed 16px above
  the bottom safe area: Home · Library · [ + ] · Users · More.
  "+" = round accent button → bottom sheet "What are you adding?" with one tile per folder.
  "More" → bottom sheet: Site Settings, Change password, View site, theme toggle, Log out.

FOLDERS (the core idea: every upload type is a folder)
| Folder | Model | Item card shows | Filters |
| Events | Event (title,date,time,type,location,description,image,registrationLink,status) | image, title, date, type badge, upcoming/past | type, status |
| News | News (title,category,date,excerpt,content,image,featured) | image, title, date, category, featured star | category, featured |
| Bulletins | Bulletin (title,month,year,issue,coverImage,pdfUrl,summary,featured) | cover, issue, month year, featured | year |
| Executives | Executive (name,position,category[coordinator|rec|school-president|standing-committee|past-coordinator],school,bio,photo,whatsapp,email,order,tenure) | photo, name, position, school | category |
| Gallery | Gallery (url,category[convention|webinar|campaign|campus|outreach|all],caption) | photo, caption | category |
| Member Schools | Institution (name,acronym,assoc,state,type,quota,dental_quota,status,order) | acronym tile, name, state, quota | state, type |
| Acknowledgement | Collaborator + director/web-dev settings | photo, name, role | — |
Folder card: Floe-style tab shape in the folder's tint, folder name, "N items", up to 3 overlapping
round thumbnails of the newest uploads (fallback: initials), "Updated 2d ago", ⋯ menu
(Open, Add new, Pin to sidebar). Whole card is a link; ⋯ is a separate button.

SCREENS
1. Home (/admin)
   - Header: "Good morning, {first name}" + today's date; primary "+ Add new" (opens the same
     "What are you adding?" chooser), secondary "View site ↗".
   - Stat row: HERO card (dark-green gradient) "Total uploads" + "+N this month"; plain cards
     "Upcoming events", "Executives", "Registered users"; each has a round ↗ link to its page.
   - "Library" row: folder cards (horizontal scroll on mobile), "See all" → /admin/library.
   - Two columns (stack on mobile):
     a) "Recent uploads": Floe image cards across all folders (folder chip, title, time ago).
     b) "Needs attention": auto-generated chores with one-tap fixes, e.g. events whose date has
        passed but status is still "upcoming"; executives with no photo; bulletins with no cover;
        no featured bulletin; news with no image. Empty state: "All caught up."
   - "Recent registrations" compact list → "View all users".
2. Library (/admin/library): all folders as a grid + search.
3. Folder view (same partial for every collection, existing URLs: /admin/events, /admin/news,
   /admin/bulletin, /admin/executives, /admin/gallery, /admin/institutions, /admin/acknowledgement)
   - Breadcrumb "Library / Events", title + count pill, search, filter pills, grid/list toggle
     (remember per folder), primary "+ New event".
   - Grid: image cards (image top with the card body notched over it like Floe); list: dense rows.
   - Card ⋯ menu: Edit, Duplicate (where sensible), Feature/Unfeature (news, bulletins), Delete.
   - Delete uses an in-page confirm dialog (<dialog>), never window.confirm.
   - Executives: grouped by category with collapsible sections; "Reorder" button switches to
     drag-and-drop mode and posts to the existing POST /admin/executives/reorder.
   - Empty state: tinted icon tile, "No events yet", "+ Add your first event".
4. Create/Edit drawer: right slide-over (480px) on desktop, full-height sheet on mobile.
   Plain-language labels ("Event title", "When is it?"), helper text only where it prevents
   mistakes, required fields marked, image dropzone with live preview + "or paste a link",
   sticky footer [Cancel] [Save event]. Focus trapped, Esc closes, returns focus to the trigger.
   If the server returns a flash error, re-open the drawer with the user's values intact.
5. Users: table on desktop (name, email, school, role, joined, ⋯), stacked cards on mobile;
   role toggle + delete behind ⋯ with confirm.
6. Site Settings: tabs — Contact & socials · Resource links · Hero & watermark · Account
   (change password). One Save per tab.
Flash messages become toasts (top-right desktop, top-center mobile, auto-dismiss 5s, closable,
role="status" / role="alert").

BACKEND CHANGES (keep existing contracts, add only)
- GET /admin: also pass `folders` = [{key, label, href, count, thumbs:[url…≤3], updatedAt}] and
  `attention` = [{text, href}] computed with lightweight Mongo queries (countDocuments, find with
  limit/sort/select). Keep `stats` and `recentUsers`.
- Add GET /admin/library.
- Add edit routes that do not exist yet: POST /admin/events/:id/edit, /admin/news/:id/edit,
  /admin/bulletin/:id/edit, /admin/gallery/:id/edit — same field names and upload middleware
  as the create routes; only overwrite the image when a new one is supplied.
- Add POST /admin/news/:id/feature mirroring the bulletin one.
- Every new route uses the existing admin auth middleware.

ACCESSIBILITY + UX RULES
- Works at 360px with no horizontal scroll; tap targets ≥ 44px; nav pill never covers the last
  item (add bottom padding to main on mobile).
- AA contrast in both themes; never rely on colour alone (badges carry text).
- aria-current on the active nav item; buttons are <button>, links are <a>; icons aria-hidden with
  visible or sr-only labels; drawers/sheets are dialogs with aria-modal and a labelled title.
- Every list has an empty state and a loading-safe layout (no layout shift from images:
  set aspect-ratio on thumbnails).

PROCESS
1. FIRST produce a clickable static storyboard (single HTML file, sample data, both themes, desktop
   + mobile frames) of Home, Folder view (Events), the Create drawer and the mobile pill nav + "+"
   sheet. Stop and wait for approval.
2. After approval: tokens + admin.css → shell (sidebar, rail, mobile nav, sheets, toasts) →
   Home → folder partial + drawer partial → apply to all 7 folders → Users, Settings →
   backend additions.
3. Verify: render every admin page with sample data, screenshot at 390, 768, 1280, 1440 in light
   and dark, fix anything clipped, overflowing or low-contrast. Confirm every form still posts to
   its original route with its original field names.
4. Report what changed, what was verified, and anything not verified.

DONE WHEN
A new admin can add an event, edit an executive's photo, feature a bulletin and add gallery photos
without instructions, on a phone and a laptop, in both themes, with no console errors.
```

## Make it yours
- Swap the hex values if you want the exact NiMSA green from the logo instead of `#0F5132`.
- Drop "Acknowledgement" from the folders if you'd rather it stay under Site Settings.
- If you want another font, change the one line under VISUAL SYSTEM. Good simple alternatives are
  Plus Jakarta Sans and Geist.
