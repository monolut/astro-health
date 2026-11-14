# ASTRO floating companion

ASTRO is mounted from `global-header.js` for authenticated users with the `ASTRONAUT` role, so individual pages do not need their own widget markup. The character is one reusable inline SVG; CSS animates its idle, greeting, thinking, listening, talking, happy, concerned, alert, and sleeping states. No animation framework or external asset is required.

The compact panel submits astronaut questions to the existing local assistant endpoint, `/api/v1/astronauts/me/ai/assistant/messages`. It does not build a second AI path or send records directly from the browser. The backend remains responsible for selecting bounded astronaut context and calling the configured local model. In demo mode, questions are disabled and no medical answers are fabricated.

`AstroEventController` polls the authenticated astronaut's alerts, AI summaries, care instructions, and doctor conversations every 60 seconds while the page is visible. It also listens for successful check-in, measurement, and exercise saves emitted by the shared API client. The existing SSE stream is doctor-only, so the astronaut companion uses controlled polling. Simulated alerts are ignored. Active critical/high alerts and recent confirmed instructions are surfaced with higher priority.

Drag ASTRO with mouse or touch, lock its position, minimize the panel, disable the companion, or turn roaming and greeting messages off in Preferences. These settings are stored in local storage per astronaut. Roaming pauses on mobile, when the tab is hidden, when the user locks the position, and when reduced motion is requested. Browser speech/audio is not implemented; the settings panel states that visual messages are used.

## Local use

1. Run the AstroHealth frontend and Spring Boot backend as usual.
2. Sign in as an astronaut and enable API mode.
3. Start the configured local Ollama service/model for AI replies. Without an authenticated backend session, ASTRO remains visual-only; without Ollama, the existing assistant reports the local model as unavailable.

The frontend has no dedicated automated browser-test harness. Basic interaction checks can be performed by opening any authenticated astronaut page, opening/minimizing the panel, dragging the robot, changing Preferences, and verifying that the panel follows the robot without leaving the viewport. Real alerts, doctor messages, and LLM replies require the running backend and mission data.
