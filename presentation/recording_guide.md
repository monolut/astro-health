# Manual recording guide

An MP4 recording could not be created in this workspace: no screen-capture/encoding tool was available or configured for this run. Do not present a file as recorded. This guide is for a local Windows recording with OBS Studio (or another screen recorder you already trust).

## Prepare safely

1. Start with a dedicated, disposable local database. Confirm the actual schema and Flyway history before starting Spring Boot; the PostgreSQL service was unreachable during this audit, so its state is unknown.
2. If using the synthetic roster, start with `SPRING_PROFILES_ACTIVE=demo` and `ASTRA_DEMO_DATA_ENABLED=true` only after verifying the database is the intended demo DB. Register a doctor with crew ID `DEMO-CREW`. Seeded astronaut accounts have no usable demo password.
3. Check that SIMULATED badges are visible in every view you plan to show. Do not call database seeds NASA data.
4. Use browser full-screen at 1920×1080 if available. Close unrelated tabs, notifications, password managers, and terminal windows. Never show `.env`, credentials, access tokens, database details, or personal records.
5. Pre-open the route sequence in `storyboard.md` and verify each page with the intended role. Keep the API mode/source state visible where the page offers it.

## Capture

1. In OBS, create a **Display Capture** or **Window Capture** scene with the browser only; set canvas/output to 1920×1080 and 30 fps.
2. Record a 10-second test, play it back, and confirm the text is readable and no secrets or desktop notifications appear.
3. Record the narration in one take against `video_script.md`; pause the screen recording between major scenes only if you plan to trim them. Keep total runtime between 2:45 and 3:00.
4. Use simple cuts or short fades. Avoid zooming into tiny chart labels. Do not overlay medical interpretations that the software does not compute.
5. Export H.264 MP4 at 1080p. Rewatch the exported file from beginning to end and verify the duration, audio, badges, and no accidental sensitive content.

## If the demo backend is unavailable

Do not improvise live-data claims. Use local-mode pages only where their sample data is visibly labeled; skip backend-only Medical Operations actions and describe the API path as implemented but unverified in the presentation environment. A coherent, accurate walkthrough is preferable to suggesting a broken connection is live.
