# Frontend

frontend/src/main.tsx mounts BrowserRouter, header, session guard and authentication screens. Public / renders Home.tsx and the responsive Present.tsx photograph. Section links target how, features and privacy. Protected URLs retain the requested path and invitation fragment during sign-in. Logout returns home. Unknown authenticated URLs redirect to /dashboard.

|Path|Purpose|
|---|---|
|/login|Sign-in, registration and cloud recovery|
|/dashboard|Account profile, counts, event cards and private notices|
|/create|Organizer event settings and enrollment|
|/join and /join#code=…|Invite lookup and explicit confirmation|
|/event/:id|Role-specific management, wishlist, reveal and tracking|

frontend/src/events.tsx provides shared Form, Field, Info, useLoad and event components. Forms use native constraints, named controls, server validation feedback and native dialog confirmation. Dates use UTC calendar days. Numeric inputs are sent as strings. Save wishlist after adding or removing ideas. The client checks assignmentVersion against the refreshed event before showing a recipient. Hiding, leaving the page or a stale write clears the visible match. Use Refresh event after other participants make changes. Unsaved fields will reset.

frontend/src/service.ts obtains tokens and passes Fetch errors to the active screen. frontend/src/style.css uses Tailwind, local DM Sans and Fraunces, fluid headings, keyboard focus and reduced-motion overrides. Verify form validation with npm --prefix frontend test and run tests/browser.py for desktop and mobile flows. Additional browser and assistive technology testing remains advisable.

## Interaction audit

The section links remain visible on tablet and mobile. Long event titles wrap. Invitation preview, event creation and the profile explain the display name or allow editing it. While a submission is pending, the form is inert. Feedback identifies what happened, including wishlist saves and clipboard copies. If clipboard access is unavailable, select the read-only invitation link manually.

Registration can be reopened before a draw. Extend an expired deadline first. Organizer removal invalidates the old link even for invited people who have not joined. The confirmation dialog explains the effect. Pairing controls need at least two people and default to different members. Role-specific screens are presentation controls. Server-side authorization remains mandatory.

Production deep links require the separate amplify-rewrites.json rules in Amplify Hosting. Tests cover direct loads, section navigation, authentication guards, failed submissions, profile editing, invitation code use, mutual exclusions, removal, reveal, recovery and event completion.

The shared form holds a synchronous lock for overlapping submissions. Confirmation dialogs use the action as their accessible name. The authentication form retains email within a login flow and clears password fields when the mode changes. In cloud mode, users with an existing code can open confirmation from registration or enter a reset code from Forgot password. See [UI results](BUTTON_AND_LINK_TEST_REPORT.md).

The dashboard loads 20 exchanges at a time. Counts reflect loaded cards while more are available. The profile submits its revision. A temporary opaque pendingCreate key supports retry after an ambiguous response. ProductLink checks stored URLs and shows the external hostname. Legacy query invitations are converted before the router mounts. See [interface audit](UI_UX_AUDIT.md).
