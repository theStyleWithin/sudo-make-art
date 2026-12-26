# Sudo Make Art
[![Your app | AlternativeTo](https://alternativeto.net/static/badges/badge-compact-dark.svg)](https://alternativeto.net/software/your-app/about/?utm_source=badge&utm_medium=referral)


<p align="right"><img src="build/icon.png" alt="The Sudo Make Art logo: a terminal prompt next to a paintbrush" width="140"></p>

**One offline app for design, photo editing and video editing, with swappable modes.** The same program can also write your documents, lay out a comic, make a card game, run a livestream and be your VTuber. It is made for **work projects, artists, streamers and VTubers**: open it, pick a mode from the name at the top-left, and keep going without hopping between a dozen different tools.

It started as an offline alternative to Canva: a design editor you own, with no account, no subscription and no cloud. It has since grown into its own thing. The design editor, the photo tools and the video editor are still the heart of it, and around them sit modes for streaming, VTubing, manga, writing, pixel art, music and more, all sharing one library of your own files.

- **Offline and private.** Everything runs on your computer. No accounts, no cloud, no stock assets: you bring your own files and they never leave your PC. Nothing is downloaded unless you press the button for it.
- **Native apps.** Linux, Windows (untested, see below) and Android. It does not run in a web browser.
- **Free and open.** [0BSD](LICENSE): do anything you like with the code. All code is original; third-party pieces are listed at the bottom.

> **⚠️ Windows testers wanted.** The Windows installer and portable exe are built automatically but have **never been run by the maintainer**, who only uses Linux (and tests Android on their own time). They are untested and unsigned, so Windows may show a SmartScreen warning. A Windows user reported a start-up crash ([issue #67](https://github.com/theStyleWithin/sudo-make-art/issues/67)) and **0.10.0 includes a fix for it**, but the maintainer cannot verify it on Windows: if it still crashes for you, please [open a new issue](https://github.com/theStyleWithin/sudo-make-art/issues) with what you saw. Fixes are welcome as pull requests.

![The Sudo Make Art home screen: your projects from every mode in one place](docs/screenshots/home.png)

*The home screen: projects from every mode, side by side. Screenshots in this README are of the real app, with sample content made for it (see [docs/screenshots](docs/screenshots/README.md)).*

## What's new in 0.11.0: the app itself is now the art
**Customize it! It's yours!** Colour it, arrange it, make it look like you. Everything below is in the [0.11.0 release](https://github.com/theStyleWithin/sudo-make-art/releases/tag/v0.11.0).

- **Modular panels everywhere.** Side panels in Design, Video, Convert, Trim, Live, Manga, Pixels, Tiles, Music, Games, Visual Novel, CAD, House, Write, Avatar, VTuber and TCG can be swapped between sides and edges with the **hand tab** (drag to swap) and the **arrow tab** (slide a panel in and out). Home is modular too, and you can drag Recents and Assets into the order you like. It is remembered.
- **Your own colours.** Settings > **Look**: ten themes, your own colours, a different colour per mode, glow, see-through panels and a background picture. Any single panel can have its own colour: **108 colours, 24 gradients**, any colour you pick, and its own see-through slider. Right-click a panel's hand tab.
- **Home background.** One colour, a gradient, patterns on top, or **your own PNG or JPG**.
- **New design asks for the canvas colour**: the palette, see-through, or any colour.
- **Button shapes and colours**, pinned buttons, floating toolboxes.
- **Emojis and stickers** designs with platform sizes, and **batch export**.
- **Assets are linked, not copied** (desktop): dragging a file in remembers where it is on your computer instead of making a second copy. If a file moves, it says so and lets you find it again.
- Hidden items now work with folders both ways.

## Earlier: what was new in 0.10.0
The biggest update so far. Everything below is in the [0.10.0 release](https://github.com/theStyleWithin/sudo-make-art/releases/tag/v0.10.0).

| | |
|---|---|
| ![Your account card: a nameplate, an avatar decoration and a name colour only you chose](docs/screenshots/accounts-profile.png) | ![Drawing on a livestream with the Design pens, shown on the stream while you draw](docs/screenshots/live-draw-tools.png) |
| **[Accounts](#local-accounts)**: name, picture, status note, decorations, your own **display name colour**, and an optional PIN lock or encrypted vault. Everything stays on the computer. | **[Draw on a stream or a video](#draw-on-a-stream-or-a-video)**: the full Design toolset over your live picture, shown on the stream as you draw. |
| ![Text styles: neon, 3D, chrome, comic, gold and more, with a font menu and Add font file](docs/screenshots/text-styles.png) | ![Sudo Make House: a two-storey plan with stairs, furniture, doors and windows](docs/screenshots/house-plan.png) |
| **[Text styles](#text-styles-and-your-own-fonts)**: ready-made looks for any words, and **your own font files** (.ttf .otf .woff .woff2) that work in Design, Write and Live. | **[Sudo Make House and CAD](#sudo-make-cad-and-sudo-make-house)**: floors, stairs, plans from photos (beta) and 3D printing (beta). |

Also new:
- **Record video or audio only (MP3)** in Sudo Make Live: the **Rec** button asks which.
- **Sudo Write Stuff**: trackers with click-to-check boxes, planners, a password sheet, and schedule templates for Kick, blaze.stream, Rumble and Twitch, plus an Odysee article. Printing for Write, Design, Manga and TCG.
- **Sudo Make Video**: a free music and sound effects browser, upload-limit checks per site, a media panel with folders, and a **Trim audio** tool.
- **Design**: Emojis and stickers sizes, researched platform sizes, **pinpoint cut-out** (keep one object), pixel-art output in Convert images, and side panels you can drag wider or narrower.
- **Home**: a random quote headline each time you open the app (turn it off, or add your own, in Settings → Home quotes).
- **Phone**: a taller, scrollable app menu.
- **Linux**: a **.deb** package next to the AppImage. **Android** builds are now signed with the project's own key.

## Modes at a glance
Click the name at the top-left (the logo menu) to switch. Every mode keeps its own projects, and they all show up together on the home screen.

| Mode | What it is for | Where |
|---|---|---|
| **Sudo Make Art** | The design editor: posters, social posts, thumbnails, logos, icons, banners, PDFs. Photo editing, filters, background removal and an offline image converter | Desktop, Android |
| **Sudo Make Video** | Cut, caption and export videos, plus a video converter and a lossless trimmer | Desktop |
| **Sudo Make Live** | A livestream and recording studio: scenes, cameras, screen and desktop audio, several servers at once, a virtual camera | Desktop |
| **Sudo Make VTuber** *(beta)* | Be a VTuber: camera and microphone drive a VRM avatar, and it can be a source in Sudo Make Live. Live2D import is in early testing | Desktop |
| **Sudo Make Avatar Pose** *(beta)* | Pose VRM characters, change faces and clothes, save poses for Manga | Desktop |
| **Sudo Make Manga** *(beta)* | Comic and manga pages with panels, bubbles, tones and 3D characters | Desktop, Android |
| **Sudo Make Visual Novel** *(beta)* | Visual novels from scenes, characters, choices and music | Desktop |
| **Sudo Make TCG** | Design a whole trading card game and print the sheets | Desktop |
| **Sudo Write Stuff** | A writer for stories, notes, essays and scripts, with PDF, Word and LibreOffice export | Desktop |
| **Sudo Make Pixels, Tiles, Music, Games** | Pixel art and animation, tilesets and maps, a chiptune tracker, and a small Game Boy-style game maker that uses all three | Desktop, Android |

The mode list, opened from the name at the top-left:

![the mode menu](docs/screenshots/modes-menu.png)

Handy tools that work across modes: **Text Grab** (copy text from anywhere on your screen), **Sudo Take Screenshot**, the **Assets** shelf on the home screen, a **system tray** menu, **Add to Steam**, and **profiles** you can export and import (including from HopCast).

## Get it
Pick the file for your system from the [latest release](https://github.com/theStyleWithin/sudo-make-art/releases/latest) (see its **Assets** list):

| System | File |
|---|---|
| **Linux (any x86_64 distro from 2022 on)** | `Sudo.Make.Art-<version>.AppImage`: download, `chmod +x`, run |
| **Debian, Ubuntu, Linux Mint, Pop!_OS** | `sudo-make-art_<version>_amd64.deb`: `sudo apt install ./sudo-make-art_<version>_amd64.deb` |
| **Windows 10/11 (64-bit), untested** | `Sudo.Make.Art.Setup.<version>.exe` (installer) or `Sudo.Make.Art.<version>.exe` (portable, one file). See the Windows note above |
| **Android 7+** | `Sudo-Make-Art-<version>.apk`. Signed with the project's own key: if you have an older test build, **uninstall it once**, then later updates install over the top |
| **Flatpak / Arch (AUR)** | Not published yet. The release has a `...-packaging-handoff.zip` (plus `PKGBUILD` and the Flatpak manifest) for someone who wants to submit them. They are untested drafts, see [packaging/README.md](packaging/README.md) |

To publish a new release: bump `version` in `package.json`, then GitHub → Actions → build → Run workflow, tick *publish*. (That step adds an auto-generated change list to the release notes, so tidy them afterwards.)

**Run it from source:**
```
npm install
npm start            # run the desktop app
npm run dist:linux   # build an AppImage into dist/
npm run dist:win     # Windows installer + portable exe (build on Windows; CI does this)
```

# Design, photos and video

## The design editor
![the design editor with a poster open](docs/screenshots/design-editor.png)

| the New design window: sizes for social posts, channel banners, icons and print | the image converter: JPEG XL, AVIF, WebP, JPEG and PNG, lossless, downscale, metadata removal |
|---|---|
| ![the New design window: sizes for social posts, channel banners, icons and print](docs/screenshots/new-design.png) | ![the image converter: JPEG XL, AVIF, WebP, JPEG and PNG, lossless, downscale, metadata removal](docs/screenshots/convert-images.png) |

- **Home screen** with search and Recents (thumbnails). Projects autosave as plain files in `~/sudo-make-art/projects` on desktop
- **Create a design**: social media, presentation and print size presets, plus custom sizes
- **Text**: font, size, bold/italic/align, outline, and **curved text** (arch and smile)
- **Shapes**: rectangle, ellipse, line, star; move, resize, rotate, layer order, duplicate
- **Images**: **crop** with live sliders, drag-and-drop and paste
- **Edit image**: auto-remove a plain background, magic remove by colour, erase/restore brushes, and remove watermarks/blemishes by painting over them (all local, no AI model)
- **Photo filters** (presets and sliders: brightness, contrast, saturation, hue, blur, grayscale, sepia) and **drop shadows**, applied to images and kept in exports
- **Multi-page designs** and **PDF export** (all pages, correct physical size for the print presets)
- **Fonts**: every font installed on your computer is in the font picker (searchable, each shown in its own typeface), and you can **add your own font files** (.ttf, .otf, .woff, .woff2) by dropping them in or using *Add a font file* in the picker. Added fonts are kept in your Sources library, work in designs and video text, and are embedded into PNG, JPG, PDF and SVG exports so they look the same everywhere
- **Match a font from a picture** (desktop app): in the font picker, choose *Match a font from a picture*, drop in a screenshot or PNG of some text, type the words it shows, and the app lists the closest fonts, best first. You can decline or rename any of them. The picture never leaves your computer and nothing is downloaded while matching: it is compared with a built-in index of about 3,000 open-licensed fonts (letter shapes only, made with `scripts/build-fontindex.py` from the Fontsource catalogue) and the fonts you have. In a test with 15 pictures of known fonts, the right one came first 11 times and in the top 3 for 14. It cannot name paid or custom fonts, and similar fonts can be mixed up. For an open-licensed match you can click *Get the real file*: the app shows the exact address, size, licence and the catalogue's published hash first, offers a **VirusTotal** check, downloads only when you click (only from the open catalogue), then verifies the file type, size and SHA-256 and passes it through the browser's own font safety filter before adding it. It never installs fonts into your system
- **Sources**: a persistent local library (images, video, audio) that is still there next time you open the app
- **Basics**: undo/redo, zoom, autosave, save and open project files, export PNG, JPG and SVG


## Design tools: pens, shapes and lines
- **Pens**: pen, marker, felt tip, highlighter and a stroke eraser. Pick a color from the palette, the colors already in your design, or a custom one; set weight and transparency. Strokes stay editable after you draw them (move, resize, recolor, change brush).
- **Shapes**: a searchable library of about 50 shapes (basic, stars and bursts, nature, symbols, arrows, callouts). Click to add, or Shift-click and drag on the page to size it as you place it.
- **Lines**: drag on the page to draw one (Shift snaps the angle), then give it arrow, dot, diamond, square or bar ends and solid, dashed or dotted style.

- **Sticky notes**: drop in a colored note and type on it.
- **Tables**: pick a size from the grid or start from a sheet template (budget, invoice, grade book, weekly planner, habit tracker, task list). Cells accept formulas such as `=B2*C2`, `=SUM(B2:B6)`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `ROUND`. The formula engine is a small built-in parser, nothing is run as code.
- **Signature maker**: type, draw or upload a signature (the paper becomes transparent) and drop it into your design. Saved signatures stay on this device. Right-click the page and choose **Add a signature here…** to place one where you clicked; right-click inside the signature window to switch between typing, drawing and uploading.

- **Frames**: drop a picture onto a frame and it snaps in, cropped to the shape. Shapes, letters and numbers, phone, laptop and browser windows, instant photos, film strip, retro TV and stamps. Zoom and move the picture inside the frame.
- **Collage grids**: 11 layouts of empty frames with an adjustable gap; drag your pictures in.
- **Forms**: text fields, checkboxes, radio buttons, switches, dropdowns, buttons, search bars, sliders, ratings, progress bars and tabs, for mock-ups.
- **New design window**: more sizes (flyers, postcards, invitations, logos, web banners and ads), custom sizes in pixels, inches, millimetres or centimetres with a ratio lock, and Docs and Videos entries that open the writing app and the video editor.


## New design window
The list on the left starts with **Default image size**: the sizes a standard PNG or photo usually opens at (Full HD, HD, 4K, 1024×768, square 1024 / 512 / 256, icons down to 32×32, 3:2 and 4:3 photos). Pick one to start a design at exactly that size.


## Channel icons and banners
A **Channel icons & banners** section in the New design window lists icon and banner sizes for Kick, blaze.stream, Rumble, Odysee, Twitch, YouTube, Kamtape, Discord, X / Twitter and Facebook. Rumble's banner (3600×600) and Odysee's ratios (1:1 icon, 6.25:1 cover) come from their own help pages. Kick, blaze.stream and Kamtape do not publish exact sizes, so those entries are marked *(typical)*: they are sizes that scale down cleanly, so check the site's upload screen if it shows a different number.


## Character card editor
In the **New design** window, **Character card editor** opens a page for writing a profile for an AI chat bot, laid out like the popular character-card editors: **Load**, **Edit** and **Export** sections.

![the character card editor: name, description and first message beside the character's picture](docs/screenshots/character-card.png)

- **Edit**: name, version and creator, description, first message (with as many alternative openings as you like), summary, scenario, example messages, a character's note with its depth, main prompt and post-history instructions, commentary, tags and talkativeness. A picture goes beside it (click it or drop one in), optional and cropped to a portrait card when exporting. Hover the **i** next to a field for what it is for.
- **Token counter and Cheatsheet**: two small panels at the bottom corners (closed until you click them). The counter shows a rough estimate (about four characters to a token, since the real count depends on the model); the cheatsheet puts `{{char}}`, `{{user}}`, tags and similar where your cursor is.
- **Export**: **Character PNG** (the whole profile is stored inside the picture, in the `chara` and `ccv3` text chunks, so one file is both the image and the character) or **Character JSON** (the V2 card format, with the older top-level fields too). They work with Pygmalion, Text Generation, TavernAI and SillyTavern, and with Desktop College Dorms (I checked that app's own card reader on both files).
- **Load**: drop a card `.json` or a card `.png` onto the page (V1, V2 and V3 cards are read), or pick one. A plain picture without a card inside is offered as the character's picture instead. Cards are saved automatically and show up on the home screen as "Character card".
- **Send to Desktop College Dorms** (desktop app): looks for [Desktop College Dorms](https://github.com/theStyleWithin/Desktop-college-dorms) on this computer (installed copy, Flatpak, AppImage in your usual folders, Windows install or portable exe), saves the card as a PNG in Documents/Sudo Make Art/Character cards, and starts the app with `--import-card <that file>`. Use it when the character is for that app and not for an online site. Desktop College Dorms (the version that includes [theStyleWithin/Desktop-college-dorms#50](https://github.com/theStyleWithin/Desktop-college-dorms/pull/50)) imports the card into your open profile and shows it in its card editor; if it is already running, the running window takes it. With an older version the app only starts, and the page tells you where the card file is so you can use **Library > Import cards**. The saved file is always there as a fallback. If the app is not found, the card is still saved and the page says so.

## Text styles and your own fonts
![Text styles: ready-made looks for any words, with a font menu](docs/screenshots/text-styles.png)

**Text styles** (the **Styles** button in Design, or **Text styles** on Home) turns any words into a finished look: neon sign, 3D block, chrome, comic, bubble gum, sticker, graffiti, fire, ice, gold and more. Type your words, pick a look, then **Add to design** or **Save as PNG** (see-through). Everything is drawn on your computer.

- **Your own fonts, offline.** Press **+ Add font file…** and pick a `.ttf`, `.otf`, `.woff` or `.woff2` file. The font is kept in your Sources library, so it is still there next time, and every look is redrawn in it.
- **Used everywhere.** A font you add anywhere shows up under *My fonts* in Text styles, the Design font menu, Live text sources and **Sudo Write Stuff**. HTML and PDF exports carry the font inside the file. Word, LibreOffice and RTF exports only name the font, so the other computer needs it installed.
- The font menu also lists the fonts installed on this computer. Check a font's licence before you use or share work made with it.

## Source folders
The Sources panel (design editor) now has folders. Press **+ Folder**, name it, and drag any picture, video, audio file or font into it, or drop files from your computer straight onto a folder. Folders can hold folders, can be dragged into each other or onto the breadcrumb path (Library › Photos › Holiday) to move them, and can be renamed any time with the pencil button or by double-clicking the name. Deleting a folder moves what is inside up one level; nothing inside is deleted. The folder layout is saved on this device.


## Right-click menu, copy and paste, multi-select
In the design editor, right-click an item for Copy, Paste, Duplicate, Bring to front, Send to back, Add text here and Delete; right-click empty canvas for Paste and Add text here. Ctrl+C / Ctrl+V copy and paste items. The video editor has right-click menus on clips (Split, Add text, Delete) and on the preview (Add text here, Delete). In Sources, Ctrl-click (Cmd-click) to select several files or folders, or Shift-click for a range, then drag any one of them: they all move into the folder together. Dropping several on the canvas places each picture. You can also hold the left button on empty space in Sources and drag a box over several items to select them (hold Ctrl or Shift to add to the selection).


## Design editor page edges
Anything past the white page is hidden while you work (a faint ghost shows the hidden part of the selected item) and it is not deleted, so moving or resizing brings it back. Items snap to the page edges and centre while you drag (hold Alt to move freely), and pictures have Fit, Fill, Stretch and Center buttons.


## Profile decorations for Anti-Social
New design → **Profile decorations** has correctly sized canvases for Anti-Social's **nameplates** (960 × 176), **profile banners** (2400 × 400) and **avatar decorations** (576 × 576), with ready-made starting points. Pink guide shapes show where the picture and name go and where the avatar circle must stay clear. They help you place things and are never exported.

When you are done, **Export → profile decoration (.asdeco) for Anti-Social…** saves it as a pack file. Each item can come from this design as a drawing (SVG, stays sharp, keeps animation) or as a PNG, or from a file you already have: a PNG, GIF or WebP, or a short MP4 / WebM clip (3 MB at most). The window checks the shape and size, shows a preview on a mock member row, banner or avatar, and can put several items in one pack. In Anti-Social, open Settings → Profile decorations → Add my own decorations. The format is in [docs/asdeco-format.md](docs/asdeco-format.md).

**Send to Anti-Social** (desktop app): the export window has a **Send to Anti-Social** button, and Home has **Import to Anti-Social** (it asks for a `.asdeco` pack you already made). Either one looks for Anti-Social on this computer, saves the pack in Documents/Sudo Make Art/Profile decorations and starts the app with it (`anti-social --import-decorations <pack.asdeco>`, or hands it to the window if the app is already open). Anti-Social adds the decorations to **My decorations** itself and remembers them after you close it. This needs a version of Anti-Social that includes [theStyleWithin/anti-social#9](https://github.com/theStyleWithin/anti-social/pull/9); with an older one the app only starts, and the page tells you where the pack is so you can add it from Settings → Profile decorations. If the app is not found, the pack is still saved and the page says so.

## Local accounts
![the account card: a nameplate, an avatar decoration and a chosen name colour](docs/screenshots/accounts-profile.png)

Everyone who uses the computer can have their own account (modelled on how Hop-tunes keeps profiles). When the app opens it asks **Who's using Sudo Make Art?**: pick an account, make a new one, or **Continue as guest**.

- An account has a **name**, a **picture**, a **picture colour**, a **name text colour** and a private **status note** (up to 300 characters, only you see it; it sits above your name on Home and in the account card at the top right).
- The **name text colour** is yours alone: set it in *Edit account* (or Settings → Account) and it shows on Home, the top-right chip, the account card and the lock screen. It is saved only on this account on this computer, never shared or exported, so a nameplate that makes your name hard to read is easy to fix.
- Each account keeps its own **projects, library (Sources and Assets), folders, settings and live-streaming channels**, apart from everyone else's.
- **Guest** can use every tool, but **nothing is saved** when they leave, and a guest never owns anyone's data. Guest is never opened by default.
- The **first account** can take over what the app already held (the checkbox is on by default), so nothing is lost or copied.
- The top-right chip opens the account card: status note, **Switch account**, **Edit account** (and **Remove this account**, which deletes only that account's data).
- Accounts are not locked unless you choose to lock them (below). Nothing leaves the computer. Not per account (shared by the whole computer): downloaded models, tray settings, and files saved to Pictures and Documents.

### Settings: locks, the vault and decorations
The chip's card has a **Settings** button (Account, Security, Decorations). What matters is your choice:
- **No lock**: anyone who opens the app can open the account.
- **Lock with a PIN or passcode** (the "curtain"): asked each time the account opens. It hides the account from people nearby. **Nothing is encrypted**: whoever can read the files can still read the projects.
- **Lock and encrypt my projects** (the "vault"): the passcode also seals every project (contents, names and thumbnails) with AES-256-GCM. A random master key does the sealing and your passcode only wraps it (PBKDF2-SHA-256, 600,000 rounds), so changing the passcode never re-writes your projects. The key stays in memory only; it is gone when you close the app or press **Lock now**.
- **There is no recovery.** If you forget a vault passcode the projects cannot be opened by anyone. A short PIN can be guessed by trying every combination, so use 8+ digits or a passcode for a vault. The kind of project and its date stay visible so Home can sort them; the library (Sources and Assets) is **not** encrypted in this version.
- You can change the passcode, add or remove encryption (projects are re-written to match), or turn the lock off, each by entering the current passcode. Wrong tries at the lock screen are slowed down.
- **Decorations** tab: add your own avatar decoration, nameplate or banner from a PNG, JPG, WebP, GIF or SVG file, or from a `.asdeco` pack (the same packs Anti-Social imports), and replace or remove them. Big pictures are shrunk to fit; videos in a pack are skipped. You can still draw one in New design -> Profile decorations.
## Sudo Make CAD and Sudo Make House
Two more modes in the logo menu (both beta). Everything runs offline in this window.

**Sudo Make CAD** is for models you will 3D print. Add boxes, cylinders, spheres, cones, rings, ramps and pyramids; move them by dragging, by arrow keys or by typing millimetres; size and rotate them with numbers. Make any shape a **Hole**, then **Combine** to cut it out of the solids (a real solid merge, not a picture). Pick your printer (Ender 3, Prusa MK4 and MINI, Bambu Lab, or a custom plate) and it tells you the model's size, volume, rough PLA weight, and whether it fits the build plate. **Export** gives an **STL** or **OBJ** for your slicer. Undo and redo, hide shapes, mirror, drop to the plate, and your work is saved with your other projects.

![Sudo Make House: a two-storey plan with stairs, furniture, doors and windows](docs/screenshots/house-plan.png)

![the same house in 3D view](docs/screenshots/house-3d.png)

**Sudo Make House** draws house plans. Drag a **Room** (four walls and a floor), or click **Wall** by wall; add **doors, windows and open doorways** on the walls, and furniture from a library of 22 pieces (beds, sofas, tables, kitchen, bathroom and more). Lengths and areas show in metres or feet. Then switch to **3D view** (walls with real openings, glass in the windows, furniture in 3D; drag to turn, wheel to zoom; **Walls: low** cuts the walls down so you can see inside) or **Walk through** the house in first person (W A S D, drag to look, Shift to run; walls and windows stop you, doorways let you through). **Examples** loads a studio flat or a two-bedroom house to start from. Save the plan or the 3D view as a PNG.


### Plans from photos (beta)
**From photos (beta)** in Sudo Make House builds a plan from pictures you take, and everything stays on the device. You mark the corners and give one real measurement; nothing is guessed from the pictures, so there is no automatic reconstruction. It has tabs for a photo of a plan, a photo of a floor, an object from a photo, a **room by turning** (photos taken turning on the spot: you click where each wall meets the floor, mark doors, windows and furniture, and add the room to the plan), 3D from many photos, and colours. **Print to scale** prints a plan to real scale on normal printers. Tested with made-up photos only, so expect rough edges.

### 3D printing (beta)
Sudo Make CAD (Export, "3D print check and parts") and Sudo Make House ("3D print (beta)" button) can prepare a model for a 3D printer: pick your printer's bed, scale it (a house becomes a scale model, 1:50 to 1:200 or your own), cut anything too big into pieces that fit (flat cuts, glue them), check the surface for gaps and thin walls, and save STL files (millimetres) for Cura, PrusaSlicer, Bambu Studio or OrcaSlicer. A house can be printed whole, one floor at a time (stack them), with or without furniture.

**This is a beta, and an honest one:** the developer does not own a 3D printer, so none of this has been printed. The sizes, volumes, cuts and open-edge checks are real geometry and are tested, but filament weight and print time are rough guesses, the "gaps" warning can be a false alarm where shapes overlap, and pieces have no alignment pegs. If you have a printer, please try it and open an issue with what happened (a photo helps): outside testing is exactly what this needs. Always look at the model in your slicer first.

**A small, hopeful ask:** if you happen to be someone who would like to donate a whole 3D printer to help improve Sudo Make Art's 3D printing beta, the developer would be glad to hear from you. It is not expected (that is a lot to ask of a stranger), but it is not impossible that someone out there would like to help speed this up. Open an issue on this repository or reach out through the developer's GitHub profile, and we can talk about how it could be received. Otherwise, progress will rely on the issues that users post, which is also perfectly good.

## Custom PC icons
A **Custom PC icons** category in the New design window, for people who theme their desktop: folders (classic, dark, flat), CDs and DVDs (dark or silver), SD and microSD cards, rounded and round app icons, and a presentation sheet for each kind (a ready-made "my icon pack" picture), plus the usual icon sizes (1024 down to 16). Everything is made of ordinary shapes and text, so recolor it, swap the symbol or letters, resize it. Shapes can now have a two-colour gradient (straight or radial), and a page can be transparent (shown as a checkerboard). Export as PNG (keeps the see-through background), SVG, **ICO** (Windows icon, 16 to 256) or an **icon set zip** (PNG sizes 16 to 512 laid out like an icon theme, plus the SVG).


## Game covers and game icons
A **Game covers & icons** category (next to Custom PC icons) for custom artwork: boxed cover icons, round icons with a silver or colored ring, squircle icons, 2:3 covers, wide capsules, 16:9 banners, 3:1 hero banners, a transparent logo, and posters. Each has a picture frame: drop your game's art onto it and it snaps in and crops to the shape, then edit the title text. The sizes suit artwork for a Steam library entry (see Add to Steam), and the icon ones export as PNG, ICO or an icon-theme zip.


## Converting images and videos
- **Convert** (desktop app): batch-convert images between **JPEG XL, AVIF, WebP, JPEG and PNG**. Add files or whole folders (drag and drop works), pick quality and effort, lossless, **lossless JPEG transcoding** (JPEG → JPEG XL, fully reversible), **downscale** by percent, fit-inside size, shortest side, longest side or megapixels (never enlarges), choose where the files go (folder structure is kept), what to do if a file exists, keep the original date, and optionally move originals to the trash. Several files convert at once, with progress and time left. Metadata is not copied
- **Convert videos** (desktop): drop videos or whole folders in. Every video inside is found, converted (MP4 H.264, H.265 or AV1; MKV H.265 or AV1; WebM VP9 or AV1; MPG (MPEG-2 video with MP2 audio, for older players and editors); repackage without re-encoding; or audio-only MP3). Pick a **quality preset** (Smallest file, Balanced or High quality) or fine-tune with the quality slider (CRF) and speed; the presets map to sensible numbers for each codec (for example H.265 Balanced is CRF 26, AV1 Balanced is 38, and AV1's numbers run about 10 higher than H.265's for the same look). The built-in FFmpeg encodes AV1 with libaom, which is slow. If you have an FFmpeg with **SVT-AV1** (a much faster AV1 encoder), choose it with “Use my own FFmpeg…” and the app uses it automatically and written to an output folder you pick, with the **same folder layout** as the source: the dropped folder comes along, empty sub-folders too, and subtitles, posters and other files can be copied across. Videos already in the target format are copied instead of re-encoded, the original is only trashed (if you ask) when the result looks complete, and Cancel really stops.


## Video editor (Video tab)
![the video editor: media bin, preview, timeline with a caption clip](docs/screenshots/video-editor.png)

- Timeline with video/image, audio and text lanes; drag clips, drag edges to trim, **split** at the playhead
- **Detach audio** onto its own track, trim/split/move it separately, or **replace the visuals** and keep the audio
- Text over video (drag it in the preview), volume per clip, fill-frame or fit-inside framing, undo/redo
- **Speed** (0.25x to 4x) and **fade in/out** per clip, for picture and sound
- **Watermark removal** on video: drag a box over a logo and it is filled from the surrounding pixels on every frame. *Track movement* makes the box follow a logo that moves around (small marks over simple backgrounds work best). Filters work on video clips too
- **Overlay images** on video (your own logo or watermark): move, resize, rotate, fade, swap the image
- **Transitions** between clips: cross-fade, dip to black, wipes, slides and zoom. Picture and sound both cross over
- Export to **WebM** everywhere (records the preview in real time), and **MP4 (H.264/AAC), fast** in the desktop app: every frame is rendered on its own and encoded by the bundled FFmpeg, which is quicker than real time on a typical PC (about 1.1x on a 4-core machine with no GPU). If your FFmpeg build has NVIDIA's encoder (set `SMA_FFMPEG` to its path), export uses the GPU automatically; the bundled build does not include it


## Video: captions and animated stickers
- **Captions**: ten caption styles (classic, boxed, yellow, pop caps, neon, comic, minimal, word-by-word highlight, highlighter, retro screen), a caption list where you set the words and timing, and import / save of `.srt` and `.vtt` files. Long lines wrap automatically. Everything is typed or imported by you; nothing is uploaded and no speech model is downloaded.
- **Animated stickers**: emoji and built-in vector shapes that bounce, pulse, beat, spin, wiggle, shake, float or pop in. Drag them in the preview, change size, speed and animation in the panel.


## Video: free music, sound effects and upload limits
![Free music and sound effects: search, CC0 and public domain by default](docs/screenshots/video-free-sounds.png)

- **Free sounds** (Media panel → *Free sounds…*, desktop): search royalty-free music and sound effects on Openverse. Results are **CC0 or public domain by default**, which need no credit; **CC BY** sounds are shown only if you tick the box (free to use, but you must credit the author). Searching sends only the words you type to openverse.org, and **nothing downloads until you press Download** on one sound. Each file is saved with its licence, and **Copy credits** collects the credits you owe.
- **Check limits…** compares your video's length and size with the upload limits of sites you pick, before you export.
- The **Media** panel has folders, previews and drag-into-folder, the same as Sources in Design. **Trim audio** (next to Trim video) saves just the part of a sound you choose, with optional fades.

## Trimming a video
- **Trim video** (desktop): open a video (or drop one in), watch it in the preview, and drag the two handles on a timeline of thumbnails to pick the part to keep; type exact times, press I and O to set the start and end where the playhead is, step by frame or keyframe, and see the keyframes marked on the timeline. It works like GNOME's Video Trimmer: the default **Lossless** cut copies the video and sound without re-encoding, so even a long film is cut in a fraction of a second with no quality lost, and it can only begin on a keyframe (the yellow marker and a note show where it will really start). **Exact** re-encodes (H.264) so the clip starts on the very frame you chose. You can also remove the sound. The original is never changed; videos the preview player cannot show get an optional lighter preview copy (the cut still uses your original). Works with MP4, MKV, AVI, MOV, WebM, MPG and the other formats the converter reads.

## Privacy: metadata remover (on by default)
Exports leave out hidden personal details. Image conversions, the design export (embedded photos in SVG), video conversions, the video trimmer and the video editor drop EXIF and GPS location, camera and phone details, dates, titles, comments, XMP, chapters and encoder stamps. The pixels are not touched, and the rotation flag of a photo is kept so it still shows the right way up. One "Remove metadata" checkbox appears in each tool and they share the setting; untick it to keep the details.


## Local AI image generation (desktop only)
Open the **AI** tool: generate an image from a prompt, or edit the selected image (img2img with a strength slider), then add the result to your design. Everything runs on your computer; nothing is sent anywhere.

The app does not include an engine or models. You bring your own:
1. **Engine**: a `stable-diffusion.cpp`-compatible command-line build (CUDA for NVIDIA, Vulkan for AMD/Intel, and/or a CPU build). Download it from that project's releases and point to it under *Engines and advanced*.
2. **Models**: put `.safetensors`, `.ckpt` or `.gguf` files in the models folder (the **Models folder** button opens it). SD 1.5 and SDXL style single-file models are the supported path; other model families can be tried through *Extra engine arguments*.
   - **Get a model** (desktop only): searches Hugging Face for GGUF image and video models, looks at your graphics card, video memory and RAM, and marks each file *Comfortable*, *Slow* or *Too heavy* for your PC, with a ★ on the one that puts the least strain on it (an RTX 2060 and an RTX 5090 get different picks). Nothing downloads until you click. Before you do, you get a VirusTotal link (by hash, nothing uploaded). The download only accepts Hugging Face's own servers (every redirect hop is checked), keeps the file under a temporary name until its size and SHA-256 match what Hugging Face publishes and it parses as a well-formed GGUF, and scans it with ClamAV too if installed. Old `.ckpt`/`.pt`/`.bin` formats (which can run code) are never offered. The hardware check runs locally and nothing is sent anywhere.

**Memory fallback.** The app reads your free VRAM and RAM and picks a mode for every run: fits in VRAM, runs on the GPU. Not enough VRAM (for example SDXL on an RTX 2060 with 6 GB), keeps the compute on the GPU and parks the weights in system RAM. Little or no VRAM, or no GPU, runs on the CPU using system RAM. The AI panel shows which mode it chose and why. Slower modes still finish; they just take longer.

The app adds no content filter of its own: what you can generate depends on the model you load, and you are responsible for what you make with it.

**AI fill**: in *Edit image*, paint an area, describe what belongs there, and the engine replaces just that area.

**Video generation (experimental)**: *Generate a short video* uses the engine's video mode and converts the result to MP4. Video models need extra files (VAE, text encoder); pass them under *Extra engine arguments*. Expect many minutes for a few seconds on a mid-range GPU.


# Streaming and VTubing

## Sudo Make Live (desktop)
![Sudo Make Live: scenes, sources and the audio mixer around a preview](docs/screenshots/live-studio.png)

A livestreaming and recording studio inside Sudo Make Art, shaped after the author's own app HopCast: the same layout (channel bar on top, menu bar, big preview, Properties and Filters strip, Scenes / Sources / Audio Mixer docks, Go Live and Rec at the bottom, a tool column on the right) and the same ways of working. Open it from the **Live** button next to Trim video, or from the logo menu.
- **No account, no nudges.** You type your own server address and stream key (RTMP, RTMPS or SRT, and RIST if your FFmpeg has it). There are no platform buttons, no suggestions of where to stream, and no viewer or follower numbers.
- **Several servers at once from one encode.** Click channels in the bar to switch them on, then Go Live: the picture is encoded once and copied to every channel and to a recording. A channel that fails does not stop the others, and each reconnects by itself (retrying over IPv4 when it needs to).
- **Keys stay yours.** Stream keys are stored encrypted (AES-256-GCM) in the app's own storage, with the unlocking key in a separate owner-only file, and are masked in everything shown. Tools > Back up settings now / Restore settings from a backup keeps snapshots of scenes, settings and channels (a daily one is made automatically).
- **Scenes and sources.** Scene Collections, scenes, screen or window capture, cameras, pictures, video and sound files, text, colors; filters (opacity, brightness, contrast, saturation, grayscale, blur, mirror); snapping; Cut or Fade transitions; Studio mode (set up the next scene before it goes out); an Audio Mixer with level meters (add monitor or loopback inputs to capture what the computer plays); Music from your Sources; a Pen that draws on the picture and goes out with the stream; Profiles for output settings; Notifications; and a Sudo Take Screenshot button.
- Also in Live: **Desktop Audio** (what the computer plays, see below) and a **virtual camera** on Linux. Not included (yet): dual (horizontal and vertical) output.
- HopCast is GPL-2.0 (it is built from PRISM Live Studio and OBS Studio). Sudo Make Live copies how it looks and works, not its code: everything here is new code, so Sudo Make Art stays 0BSD.



## Draw on a stream or a video
![The Design pens open over a live picture, with a switch to show the drawing on the stream while you draw](docs/screenshots/live-draw-tools.png)

In **Sudo Make Live**, the **pen button** in the right-hand tool column opens the full Design toolset (pens, shapes, text, styles, tables and the rest) on a see-through page over your live picture. With **Show on the stream while I draw** ticked, what you draw reaches the stream a moment later, and drawing never pauses or interrupts the stream. **Put it on the stream** keeps the drawing as a picture on top of the scene; select it in the Sources list to move, hide or **Edit the drawing…** again. **Cancel** puts the stream back the way it was. Switching away from Live while drawing does not drop your screen share.

![the finished drawing, now a Drawing source on top of the scene](docs/screenshots/live-draw-on-stream.png)

The same idea works in **Sudo Make Video**: the **Draw** button opens the Design tools over the frame under the playhead and puts the drawing on a new overlay clip. (The video editor cannot update live, so there is no live switch there.) Very large drawings (over about 1.5 MB of editable data) keep the picture but lose their editable layers.

## Record video or audio only
![the Rec button asks: record video, or record audio only (MP3)](docs/screenshots/live-record-menu.png)

The **Rec** button in Sudo Make Live asks what to record: **Record video** (MKV or MP4, set in Settings → Recording) or **Record audio only (MP3)**. Press it again to stop. Recordings go to the folder you pick in Settings.

## Desktop audio in Sudo Make Live
**Desktop Audio** (Sources, + then Audio) puts what the computer is playing into your stream and recording: games, music, a browser. On Linux it records your sound card's monitor with `parec` (package `pulseaudio-utils`, also works on PipeWire) or `pw-record` (package `pipewire-bin`), and you can pick the default output (it follows the system's default output if that changes, for example when you plug in headphones) or a specific output such as speakers or HDMI. It reconnects by itself if the sound server restarts. If neither tool is installed the source says so and how to fix it. On Windows it uses system loopback sound. It goes into the Audio Mixer with its own volume, mute and meter, and, like other inputs, opens when you go live or record.


## Sudo Make VTuber (beta)
| the VTuber studio: camera tracking settings (the app asks before downloading its one tracking model) | Sudo Make Avatar Pose with the built-in character |
|---|---|
| ![the VTuber studio: camera tracking settings (the app asks before downloading its one tracking model)](docs/screenshots/vtuber-studio.png) | ![Sudo Make Avatar Pose with the built-in character](docs/screenshots/avatar-pose.png) |

Pick **Sudo Make VTuber** from the logo menu to be a VTuber with your own VRM model (VRoid Studio makes them). The pages down the left:
- **Model**: import `.vrm` files into a library (kept on this computer), pick one, unload it, filter the list, and turn on **Model lock** so it cannot change by accident.
- **Camera**: face tracking drives the head, eyes, eyebrows, mouth and smile. Choose the camera, tracking quality (fast, good, best), an FPS limit, what the model does when tracking is lost (go back to the default pose or stay put), automatic or manual parameter calculation (with a calibrate button), whether blinking is linked (never, always, when the head is turned), mirroring, and the sensitivity of blinking, eye opening, mouth, smile and eyebrows, each with a reset.
- **Microphone**: the mouth follows your voice. Set the device, volume gain, volume cutoff and frequency gain, and choose volume lip sync or vowels (A, I, U, E, O) with a short calibration for each vowel.
- **Mouse & idle**: the head can follow the mouse pointer, and the avatar blinks, breathes and sways a little so it never looks frozen.
- **Display**: app FPS (60, 30, 24, 15), picture size (including portrait and square), transparent or solid-colour background, zoom and position, outline and style.
- **Output**: **Add to Sudo Make Live** puts your VTuber into the current Live scene as a source. It runs its own camera tracking and microphone, has a see-through background, and can be moved, resized and given effects like any other source. Its Properties let you switch tracking on or off or reload your studio settings.

Camera tracking needs one download, only if you press the button for it: MediaPipe's Face Landmarker model (about 3.8 MB, Apache-2.0), which the app checks against a fixed size and checksum before keeping it. Everything else, including the tracking code, ships inside the app, and your camera picture and microphone sound are never recorded or sent anywhere. Also in the VTuber studio: **Record animation** (WebM, with an optional microphone track), a **virtual webcam** on Linux, and **Live2D** models (see below).


## VTuber: Live2D, recording and virtual webcam
- **Live2D models** (a `.zip` containing a `.model3.json`, `.moc3` and textures, Cubism 3 or newer) can be imported on the Model page. Live2D's "Cubism Core" is Live2D Inc.'s proprietary software and is not part of this app, so the first time you import one the app shows Live2D's licence link and a tick box, and only downloads the file (about 200 KB, straight from Live2D) after you accept and press the button. Head turns, blinking, eyebrows and mouth follow your camera and microphone. Not supported yet: physics (swaying hair and clothes) and Live2D's own motion and expression files.
- **Record animation** (Output page) saves the preview as a WebM video at your chosen picture size, with a background colour (WebM from the browser cannot keep see-through backgrounds) and an optional microphone track.
- **Virtual webcam** (Output page, Linux): your avatar appears as a webcam in Zoom, Discord, a browser or OBS. It needs the `v4l2loopback` driver, which an administrator has to install and load; the app shows the commands. There is no virtual webcam for Windows or macOS yet, and Spout and NDI output are not built (Spout needs Windows-only native code, NDI needs NDI's own runtime).
- The **tray menu** now has **Text Grab**.


## NDI and Spout output (VTuber)
The VTuber Output page can send your avatar, with its see-through background, to other programs:
- **Spout** (Windows): a small helper, `sma-spout.exe`, is built with the Windows app from the Spout2 SDK (BSD 2-Clause) and publishes your avatar as a Spout sender that OBS (with a Spout plugin) and similar tools can read.
- **NDI** (network): NDI's software cannot be bundled with Sudo Make Art, so this works when the FFmpeg you chose in the converter settings was built with NDI support (`libndi_newtek`). If it was not, the page says so. Everything goes through a local pipe; nothing is uploaded by Sudo Make Art.
Both are new and have only been checked on Linux with stand-ins for the helper and for FFmpeg. The Spout helper has never run on a real Windows machine yet, and NDI has never run against a real NDI runtime.


## Sudo Make Avatar Pose (beta)
Pick **Sudo Make Avatar Pose** from the logo menu to pose VRM characters (from VRoid Studio and others). Open a `.vrm` or drop one on the window, then:
- **Turn the camera**: drag to orbit, scroll to zoom, Shift-drag to move, or pick an angle (front, three-quarter, side, back, above, below, waist up, bust, face).
- **Pose**: ready-made poses (walking, running, punch, kick, jump, salute, sitting and more) or bend any part yourself. Click a dot on a joint, then use the sliders for arms, legs, spine and head. There are copy-to-other-side and swap-left-and-right buttons.
- **Face**: the model's own expressions (happy, sad, angry, relaxed, surprised, blink, wink, mouth shapes and any custom ones it has), as moods or sliders.
- **Outfit**: show or hide each piece (tops, bottoms, shoes, hair, accessories). **Add pieces from a VRM** puts clothes or accessories from another model on this one. It works best between models that share VRoid's skeleton, and results can need fixing when body shapes differ.
- **Saved poses**: save the pose under a name, export or import pose files (`.smapose.json`) and share them. Saved poses also appear in **Sudo Make Manga**: open a character, go to its Pose tab, and pick one under **My saved poses**.
- **Save picture** gives a PNG with a see-through background; **Copy picture** puts it on the clipboard. Projects are saved automatically and show on the home screen.

Models stay on your computer and carry their own licence: check it before publishing pictures.


# Creative modes
| a manga page: slanted panels, a speech bubble and a 3D character | Sudo Write Stuff, a writer for stories and scripts |
|---|---|
| ![a manga page: slanted panels, a speech bubble and a 3D character](docs/screenshots/manga.png) | ![Sudo Write Stuff, a writer for stories and scripts](docs/screenshots/write-stuff.png) |

| Sudo Make TCG: a card with its rules, stats and art | Sudo Make Games: a Game Boy-style level |
|---|---|
| ![Sudo Make TCG: a card with its rules, stats and art](docs/screenshots/tcg.png) | ![Sudo Make Games: a Game Boy-style level](docs/screenshots/games.png) |

| Sudo Make Visual Novel: scenes, choices and jumps | Sudo Make Pixels: a pixel-art sprite |
|---|---|
| ![Sudo Make Visual Novel: scenes, choices and jumps](docs/screenshots/visual-novel.png) | ![Sudo Make Pixels: a pixel-art sprite](docs/screenshots/pixels.png) |


- **Sudo Make Manga** (desktop and Android): a page editor for manga and comics. Page sizes (manga B5, A4, US comic, a tall webtoon strip, square); eight ready-made **panel layouts**, including a slanted manga one; a **Split** tool that cuts a panel with a line you drag (slanted lines make slanted panels, with a gutter between); pictures for panels (pick a file or drop one on a panel, then size and move it inside); **speech bubbles** (oval, rounded, thought cloud, spiky shout) with draggable tails, **caption boxes**, **sound effects** with outlines and tilt, **screentones** (dots, fading dots, lines, cross-hatch, kept inside their panel), **speed lines** (focus and parallel), a pen with a stroke eraser, ordering, undo and redo, and autosave. Export a page as PNG (normal or double size) or **all pages as one PDF**. Saved in a plain `sudo-make-manga` JSON format, and other modes can draw a page or a single panel from a saved manga file.
  - **3D characters**: make an anime-style male or female character (body shape, face, eyes, hair, outfit, colours, accessories), or **import a VRM model**; drag it from the character list onto a panel, then pose it (ready-made poses plus a joint-by-joint editor), turn it round, change the camera and draw it as ink and tones, grey or colour. Choices are thumbnail grids (hair, eyes, outfit, accessory, expression, ready-made pose, camera angle). Nine **expressions** (smile, calm, laugh, surprised, angry, sad, shy, wink, smirk) are picked per placed character, outfits include a school uniform with sailor collar, a blazer with tie and lapels, T-shirt, dress and sportswear. Characters are always still. Imported VRM models keep their author and licence details, shown in the editor: check the licence before you publish pages that use one. Your models and pictures stay on your device. Pictures (JPG, PNG) can be dropped straight into panels. Limits: VRM face expressions and hair physics are ignored; the built-in maker makes simple stylised figures, so a VRoid Studio model gives the best looking result.
- **Sudo Write Stuff** (desktop): ![a tracker in Sudo Write with check boxes you click](docs/screenshots/write-tracker.png)
  **New in 0.10.0:** document styles (checklist tracker with click-to-check boxes, password sheet, contacts, planners, habit tracker, budget, inventory, invoice), schedule templates for **Kick, blaze.stream, Rumble and Twitch** (with each site's title limits) and an **Odysee article**, printing, and your own fonts.
  A writer for stories, notes, essays, letters and scripts. Headings, bold, italic, underline, strikethrough, super and subscript, fonts, sizes, text and highlight colours, alignment, bulleted and numbered lists (with indenting), quotes, links, tables (Tab moves between cells), horizontal lines, page breaks and **pictures** (JPG, PNG, GIF; drag and drop or paste, size and align them). Find and replace, an outline of your headings, word and page counts, a word goal with a progress bar, typewriter mode, a distraction-free **Focus** mode, four themes, zoom, and page setup (A4, US Letter, A5, US Legal; margins; line spacing; default font and size; page numbers). Start from a template (blank, story or novel, notes, essay or report, letter, screenplay). Everything autosaves. **Export as PDF** (real, selectable text), **Word (.docx)**, **LibreOffice Writer (.odt)**, **Rich Text (.rtf)**, **plain text**, **Markdown** or a **web page**, and **open** `.docx`, `.odt`, `.txt`, `.md` and `.html` files. The Word, LibreOffice and RTF files are written by code made for this project (no Office or LibreOffice needed to make them) and were checked by opening them in LibreOffice, pandoc and python-docx. Not included yet: spell check (it would need dictionaries downloaded, which only happens when you say yes), comments and tracked changes, headers, footnotes and columns.
- **Sudo Make TCG** (desktop): design a whole trading card game. Five frame styles (classic, modern dark, fantasy gold, sci-fi, minimal) plus a **blank card** with no text boxes, five card sizes (standard, tarot, mini, square, bridge), card types with their own colours, cost, stats, rarity gems, rules text with **bold**, *italic* and `{1}` symbols, flavour text, artist credit and copies per deck. **Your own art** (JPG, PNG, WebP or **animated GIF**) goes into the picture box by clicking it or dropping a file on it (a GIF plays in the editor and you choose the frame the printed card uses), and a picture can also be the **background of the entire card**: behind the frame, or full art with see-through text panels. **Holographic foil** (rainbow, prism shards, glitter, etched lines) can cover the picture, the frame or the whole card; in the editor the shine follows your mouse. Card backs, a deck page with a cost curve and a "draw 7" test hand, spreadsheet (CSV) import and export, and art from your Sudo Make Manga pages and panels. Export a card as **PNG or JPG**, every card as one file each (to a folder you choose), **picture sheets** for tabletop programs, or a **PDF**: print sheets at real size (3 × 3 on A4 or US Letter, bleed, crop marks, optional matching back sheets for double-sided printing) or one card per page.
- **Sudo Make Visual Novel** (desktop, beta): write a story out of scenes. Each scene is a list of steps: lines of dialogue (narration or a character, with expressions), backgrounds, characters shown left, middle or right, music, sound effects, choices that branch, jumps, variables ({name} shows one in a line) and conditions, full-screen pictures, movies, waits, shakes and flashes. **Your own pictures, animated GIFs and videos** go in by drag and drop (a video loops silently as a background, or plays with sound in a Movie step); drop files on the scene list to get a scene per file, drag scenes and steps to reorder them. A live preview shows what the player sees at the selected step. **Manga and Music work together with it**: add a manga's pages or panels as pictures, turn a manga's 3D characters into visual novel characters with nine expressions, and add a Sudo Make Music song as the soundtrack. Export is **only** as a program: a one-file **Linux program** (`.run`) or a **Windows program** (zip), the same way Games does it (Electron's official runtime, downloaded only after you agree, checked against the SHA-256 Electron publishes; the finished program has no network access). The player has a title screen, text speed, auto and skip, history, six save slots and Esc for the menu. A story is one `sudo-make-vn` JSON file holding its pictures and sounds. Not tested: Windows and Android.
- **Beta**: Sudo Make Manga and Sudo Make Visual Novel are marked beta. The built-in character maker makes simple stylised figures; for the best looking results use a VRM model or your own pictures.
- **Sudo Make Pixels** (pick it from the name at the top-left; works on desktop and Android): a pixel-art and sprite editor. Pencil, eraser, fill, line, rectangle, ellipse, colour picker, move and pan; brush sizes, left–right and up–down mirror drawing, a pixel grid; palettes (including a 4-colour handheld green) with a main and a second colour; layers (hide, opacity, reorder, duplicate, merge); animation frames with onion skin and playback; undo and redo; autosave. Exports PNG, sprite sheet and animated GIF, scaled with sharp pixels. Sprites are saved in a plain, documented JSON format (`sudo-make-pixels`, version 1) so other modes can use them later. Keys: B pencil, E eraser, G fill, L line, R rectangle, O ellipse, I pick, M move, H or Space pan, X swap colours, [ and ] brush size, Ctrl+Z undo.
- **Sudo Make Tiles** (works on desktop and Android): a tileset and tilemap editor made with Game Boy games in mind. Tile editor with pencil, eraser, fill and colour picker, flip, rotate and edge-wrapping slide (for seamless tiles) and a live 3×3 seamless preview; an indexed palette, so changing a colour recolours every tile that uses it; a Game Boy mode (4 shades, 8×8 tiles, a 20×18 screen map) or a colour mode; a map painter (paint, erase, fill, pick); an **auto-tile generator** that makes a 16-piece edge set from one tile and then picks edges and corners for you as you paint; and **Import from Pixels**, which cuts a Sudo Make Pixels sprite into tiles (repeats are merged to save tile space) and lays them out on the map. Exports a tileset sheet PNG, a map PNG, and Game Boy source (`.c`: 2-bits-per-pixel tile data and the map, ready for GBDK-style `set_bkg_data` / `set_bkg_tiles`). Saved in a plain `sudo-make-tiles` JSON format.
- **Sudo Make Music** (works on desktop and Android): a tracker for hand-making retro handheld-style music. Four channels like a classic handheld console: two **pulse** channels (12.5 / 25 / 50 / 75% tones), a **wave** channel with a hand-drawn 32-step waveform (presets included), and a **noise** channel (smooth 15-bit or metallic 7-bit). Pitches are snapped the way the real chip's registers snap them, volume and fades come in 16 steps, and each channel can be panned left, right or both. Type notes like a tracker (Z S X D C V… and Q 2 W 3 E… for the octave above, or use the on-screen keyboard), with instrument, volume and effect columns: arpeggio, slide up/down, vibrato, volume slide, note cut, speed change and duty switch. A song order with reusable patterns, a loop point, mute/solo, undo/redo, an example song, autosave, and WAV export. The sound engine is a separate file, so other genres can be added later. Songs are saved in a plain `sudo-make-music` JSON format.
- **Sudo Make Games** (desktop and Android): a small game maker with a Game Boy look: 160×144 screen, four shades, 8×8 tiles. Pick **platformer** or **top-down**, paint levels, place a player, enemies that patrol, coins, a goal flag and characters who talk, set lives and the title and win messages. Tiles come from **Sudo Make Tiles**, characters from **Sudo Make Pixels** and music from **Sudo Make Music**; they are copied into the game so it stays whole. Press Play to try it. Export as a **playable web page** (one `.html` file), a **Linux program** (one self-unpacking file) or a **Windows program** (a zip), all of which can play with no internet (the Linux and Windows packages use Electron's official runtime, downloaded once after you say yes and checked against the SHA-256 Electron publishes), or as a real **Game Boy cartridge (`.gb`)**: a 32 KB ROM with its own program, music and sound effects, for a Game Boy or an emulator. Limits for the cartridge: levels up to 32×32 tiles, 24 things per level, 256 picture tiles in all, 16 levels, 32 KB in total; the export tells you if a game is too big. On the cartridge, sprites have three colours plus see-through (the two lightest shades are merged), text is drawn in a chunky 8×8 font, small levels sit in the top-left corner, and the music player supports notes, instruments, arpeggio, slides, vibrato, note cut, duty and speed changes (not volume slides or per-channel volume sliders). Games are saved in a plain `sudo-make-games` JSON format. The Game Boy side was tested in a strict emulator that is part of this repository (`tools/gbemu.js`, with tests in `tools/tests`); it has not been tried on real hardware.


# Tools that work everywhere

## Text Grab and Assets
![Text Grab: text read from the screen, with Copy, Save to Assets and a Send to Write Stuff list of documents](docs/screenshots/text-grab.png)

**Text Grab** (home screen, the 🔤 button in Sources, and **Grab text** in the Write Stuff toolbar) freezes your screen like Sudo Take Screenshot. Drag over any text, or point at a block and click, and it is read on this computer: nothing is uploaded and no model is downloaded (English is bundled, using tesseract.js, Apache-2.0). Light-on-dark text such as dark mode or a terminal is handled too. The result opens in a window where you can fix it, **Copy** it, **Save to Assets**, or use **Send to Write Stuff ▾**: choose *New document* or any document you already have from the list, and the text is added to the end of it. In Write Stuff, **Grab text** adds the text straight to the page you are on.

The home screen now has an **Assets** section under your projects. It shows everything kept in Sources (pictures, video, sound, fonts) plus text you saved with Text Grab. Click a picture to use it in a design, or a text asset to edit, copy or send it to Write Stuff. It follows the search box and has a type filter.


## Sudo Take Screenshot
The **Sudo Take Screenshot** button (home screen, Sources, and the camera icon in Sudo Make Live) freezes your screen. Point at a picture and the whole picture under the pointer is outlined, pixel exact, so no cropping is needed; click to save it as a PNG in Pictures/Sudo Make Art (it is also copied to the clipboard and added to Sources). Scroll for a bigger or smaller box (a picture, then its caption, then the whole card), drag to draw your own, Space takes the whole screen, Esc cancels.


## Add to Steam
The **Add to Steam** button on the home screen adds Sudo Make Art to your Steam library as a non-Steam game. It asks first, needs Steam to be closed, keeps a backup of Steam's shortcuts file, leaves your other shortcuts untouched, and does nothing if it is already there.


## Profiles: import from HopCast, export your own
- **Import from HopCast** (Sudo Make Live > Tools, or Import a profile on the home screen): finds HopCast's settings (or a folder or backup you choose) and lets you pick what to bring over: output settings (size, frame rate, bitrates, encoder, recording format and folder), scene collections (scenes with pictures, video files, text, colors, and camera and screen slots you point at your own devices), audio inputs, snapping and tray options, and your channels with their stream keys (unlocked from HopCast's encrypted file with its key file, then stored encrypted here). Nothing in HopCast is changed, your current setup stays, and imported scenes are added as new collections. Browser sources and scenes inside scenes have no match and are listed as left out.
- **Export my Sudo Make Art profile**: one `.smaprofile` file with the parts you tick: app settings and saved signatures, Sudo Make Live scenes and settings, channels (names and addresses), optionally the stream keys locked with a password you choose, and optionally your Sources library. **Import a Sudo Make Art profile** puts it all back on a new install.


## The tray menu (like HopCast's)
Right-click the tray icon for the same menu HopCast has, in the same order: **Show / Hide**, **Start / Stop Streaming**, **Start / Stop Recording**, **Start / Stop Virtual Camera** (the Live scene to a v4l2loopback camera on Linux), **Screenshot of my screen**, **Screenshot of one picture (pinpoint)**, **Screenshot of the stream preview**, **Settings** (opens Live settings even when the window is hidden), and **Exit**. HopCast's preview projectors and replay buffer have no counterpart here. Sudo Make Art adds Text Grab, a list of modes and New design, and **Reset tray settings**, which puts every tray option back to its default. The three screenshots are saved in Pictures/Sudo Make Art, copied to the clipboard and announced by a tray message, and the same three are under Live's Tools menu. Live settings > System Tray uses HopCast's wording: **Enable**, **Minimize to system tray when started**, **Always minimize to system tray instead of task bar**.


## Getting the window back from the tray
Starting Sudo Make Art again (from the launcher, a shortcut, or a terminal) now brings the running window back instead of opening a second copy, so you can never be locked out of a window that is hidden in the tray. `sudo-make-art --show` ignores "Start minimized to the system tray", and `sudo-make-art --reset-tray` puts every tray option back to its default. Live settings has a **Reset tray settings** button too. On Wayland (KDE Plasma, GNOME) "hide to the tray" minimizes the window without a task bar entry, because a Wayland app cannot reliably show a hidden window again; and if the window does not come back after Show, the tray options switch themselves off. On Linux the app checks that the desktop really has a tray; if it does not (GNOME needs the AppIndicator extension) it will not hide the window to the tray at all, and says so in Live settings.


## About the logo
The icon is a terminal prompt (`>_`) next to a paintbrush. The source is `build/icon.svg`; the PNG, Android launcher, adaptive icon and splash screens are rendered from it.


# Android, plans, help and licences

## Android
A Capacitor wrapper lives in `android/` (same web code, no internet permission, no cloud backup). The phone layout is responsive. Modes that need the desktop app (Live, VTuber, Avatar Pose, video conversion and others) are desktop only.

Releases include `Sudo-Make-Art-<version>.apk`, a release build whose version matches the app. Install it by opening it on your phone and allowing installs from your browser or file manager when Android asks. Until the project's own signing key is set up (see [docs/ANDROID-SIGNING.md](docs/ANDROID-SIGNING.md)) it is signed with a throwaway key, so to install a newer version you must uninstall the old one first.

Build it yourself with the Android SDK: `npm run android:sync` then `cd android && ./gradlew assembleRelease`.

## Planned
- Sources linking to files in place (desktop)
- A background-removal and upscaling model that runs locally
- AI background cutout for busy backgrounds (local model); the current cutout is colour-based
- Better watermark inpainting for large marks

All code is original, and no third-party templates, images or fonts are bundled.
- Live2D: a picture in the model list and using a model in the workspace, then physics (swaying hair and clothes)
- A virtual camera for Windows and macOS, and Spout and NDI output checked on real machines


## Problems, questions and safety
**Please send every complaint, bug report and request to [Issues](https://github.com/theStyleWithin/sudo-make-art/issues).** That is the one place the maintainer reads, and issues are forwarded to the maintainer's AI assistant to be worked on. Say what you did, what you expected, what happened, your system (Linux, Android or Windows) and the version from the Releases page.

**Download at your own risk.** The software is free and comes with no warranty (see the license). Whatever you download, from here or anywhere else, **scan it with [VirusTotal](https://www.virustotal.com/)** before you run it, and only download from this repository's [Releases page](https://github.com/theStyleWithin/sudo-make-art/releases). Stay safe.


## License
[0BSD](LICENSE): do anything you like with this code, no permission and no credit needed. It comes with no warranty and no support.
Please don't present your version as made or endorsed by the original author.


## Third-party
- **libjxl** (JPEG XL tools `cjxl`, `djxl`, `cjpegli`): BSD-3-Clause, bundled in the release builds from the official libjxl v0.11.1 release (checked against pinned SHA-256 hashes by `scripts/fetch-libjxl.js`). Their licence files ship in the app's `resources/bin` folder. On a source checkout, run `npm run fetch:libjxl`, install libjxl from your distribution, or point the Convert tab at your own `cjxl`.
- **Font index** (`data/fontindex.*`): small black-and-white letter pictures and widths measured from open-licensed fonts in the [Fontsource](https://fontsource.org) catalogue (mostly SIL OFL 1.1, some Apache-2.0). It contains no font software.
- **tesseract.js, tesseract.js-core and the English language data** (Apache-2.0): bundled, read text for Text Grab on your computer.
- **MediaPipe tasks-vision** (Apache-2.0): the tracking code and its WebAssembly runtime are bundled for VTuber camera tracking. Its Face Landmarker model file (Apache-2.0) is not bundled: the app only downloads it when you press the button for it.
- **Spout2** (BSD 2-Clause): compiled into `sma-spout.exe`, the Windows helper for Spout output; its licence file ships next to the helper.
- **Live2D Cubism Core** is Live2D Inc.'s proprietary software and is **not** part of this app. It is only downloaded after you accept Live2D's licence and press the button. **NDI** software is not included either: NDI output uses an FFmpeg you provide.
- **FFmpeg**: see below.
- The Convert tab was inspired by [XL Converter](https://codepoems.eu/xl-converter) (GPL-3.0) in what it does. It shares no code with it; this project's converter was written independently.


The desktop app bundles FFmpeg (through the `ffmpeg-static` package) and runs it as a separate program for video export, image conversion and format reading. FFmpeg is GPL-3.0 licensed. The full list of bundled third-party software, licences and where to get the source is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), and it ships inside the app.

## Printing and document styles
- **Print…** is in the Export menu of Sudo Write Stuff, Design (Sudo Make Art), Sudo Make Manga and Sudo Make TCG. One dialog: paper (A4, Letter, A3, A5, Legal, Tabloid, 4x6 and 5x7 photo), direction, margins (0 for edge to edge), **fit**, **fill**, **actual size**, several to a sheet, **repeat to fill the sheet** (stickers, labels, business cards, tickets), **poster over several sheets** with an overlap to tape, crop marks, black and white, and **mirror** for iron-on transfers. The preview is what gets printed. **Print…** opens your computer's own print dialog (desktop app); **Save PDF** works everywhere, Android included. TCG prints the sheets already set up in its print panel. Sudo Write prints with its own page settings.
- **New document styles in Sudo Write Stuff:** Checklist tracker, Password sheet (title, username, password, URL, tags, expires, notes), Contacts, Weekly planner, Habit tracker, Budget, Inventory and Invoice. Tables can have a coloured header with striped rows (Table… menu), a column of check boxes, and **boxes you click to check off**. Pages can be set **landscape** (Page & text…).
- The password sheet is just a table in a document. Print it and keep the paper somewhere safe, or lock your account and seal your projects (Settings, Security).
- Printing for Sudo Make CAD (3D printers) and Sudo Make House (plans to scale, 3D printers) comes with those modes.

