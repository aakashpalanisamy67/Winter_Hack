# Secret Santa, Sorted | Design flaws and solutions

Reviewed 18 December 2026. This document covers the design review of the React app, Python API, session handling and AWS configuration. It records recommendations only. The review used source code and existing browser screenshots. It did not include live AWS load tests or user interviews.

**Start with session reliability and the organizer journey.** A user should know whether they have signed out, what to do next and exactly when registration closes.

**Priority guide** — P1 addresses privacy, reliability or a core task. P2 reduces friction or maintenance costs. P3 covers polish. The final section lists optional features separately. Visual judgments are design recommendations, not measured usability results.

## 1. Authentication, privacy and scale

Evidence from [session manager](../frontend/src/sessionTimeout.ts), [API client](../frontend/src/service.ts), [Lambda](../backend/app.py), [storage](../backend/store.py) and [AWS template](../template.yaml).

| Priority | Flaw and user impact | Proposed solution | How to verify |
|---|---|---|---|
| P1 | A failed logout clears the interface while the browser may retain a working cookie. Reloading can restore access. | Show an explicit pending logout state. Offer retry, retry on reconnect with the original generation marker and block silent restoration while pending. Never store the cookie in JavaScript. | Disconnect during logout, reload, reconnect and confirm the old session is rejected. Check that a newer account stays signed in. |
| P1 | A Cognito password reset or disabled account does not immediately invalidate independent application sessions. | Add an account revocation version checked on protected requests. Advance it through trusted reset, disablement and global sign-out workflows. Define a fallback for changes made outside the app. | Open two browser profiles, reset the password and verify both old sessions lose access. |
| P1 | Users cannot inspect or revoke other signed-in devices. | Index sessions by account. Show approximate device details and last activity. Support individual and account-wide revocation with ownership checks. | Revoke another device and verify the selected device alone loses access. |
| P1 | Continuous interaction can produce roughly one activity write per second per active tab. Each update can prompt additional reads in other tabs. The configured default route rate is 30 requests per second. | Measure traffic and throttling. Coalesce redundant cross-tab checks, suppress duplicate interaction events and separate activity traffic from business requests. Preserve the last accepted activity and exact idle boundary. | Load-test typing, multiple tabs and ordinary event actions together. Check throttling, cost and expiry at 1,800 seconds. |
| P1 | A delayed trailing activity callback can run after a tab resumes and report an old interaction as fresh. | Track when the input occurred, discard stale callbacks and cancel queued sends on suspension or logout. Revalidate on return without renewing. | Suspend during a typing burst, resume after 20 minutes and check that the old input cannot restart the timer. |
| P1 | A sign-out click can also send an activity update immediately before logout. A failed logout could then leave a freshly extended session. | Exclude sign-out controls from activity reporting and cancel pending updates before starting logout. | Inspect network calls during sign-out, including when the logout request fails. |
| P1 | The raw API Gateway URL and an unrelated hosting domain are cross-site. A Lax cookie may be absent on API requests even when CORS is correct. | Use a same-site HTTPS custom domain or same-origin proxy. Validate the frontend and API pair during deployment and test real browser cookie behavior. | Verify login, reload, mutation, logout and cookie deletion on the intended staging domains. |
| P1 | The local tests cannot prove the deployed Lambda package, Cognito exchange, TLS, CORS or DynamoDB permissions work together. | Add a staging release checklist with a Linux Lambda build, disposable identities, redacted logs and explicit approval before provisioning resources. | Record results from an authorized staging run before production rollout. |
| P2 | Continue Session can fail without a visible explanation while the countdown continues. | Disable repeated clicks while checking, show a pending state and give a retry message if verification fails. Keep the original deadline until success. | Simulate a slow response, offline mode and a rejected renewal. |
| P2 | The eight-hour absolute cap uses the same warning as idle expiry. Continue cannot extend that cap. | Return an expiry reason and distinguish reauthentication from idle renewal. Offer Sign in again when the cap is approaching. | Test continuous activity through hour eight and check that the message is accurate. |
| P2 | Scrolling through a long wishlist with a mouse wheel does not currently count as activity. | Decide which reading interactions qualify. If wheel input counts, use trusted input with rate limiting and exclude automatic scrolling. | Compare manual wheel input with programmatic scrolling and background polling. |
| P2 | The login flow cannot complete an MFA challenge. Enabling mandatory MFA today could block users. | Implement Cognito challenge handling, enrollment and recovery before enabling the policy. Keep challenge state short-lived and out of URLs. | Test successful, incorrect, expired and abandoned challenges. |

## 2. Dashboard and navigation

Evidence from [dashboard and event components](../frontend/src/events.tsx) and [navigation](../frontend/src/main.tsx).

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | Event cards describe status but leave users to infer the next step. | Give each card a role-aware action such as Invite friends, Complete wishlist, Reveal recipient or Update gift. Put urgent tasks first. |
| P1 | Active and organized counts use only loaded pages. Users can mistake partial statistics for account totals. | Supply account-wide counts from the API or explicitly label every count as applying to loaded events. Test with more than 20 exchanges. |
| P2 | Upcoming and completed events share one list. Older events can bury the next exchange. | Default to upcoming exchanges ordered by date. Add Active, Organizing and Completed filters and search across all pages. |
| P2 | Joined count and capacity are text only. Organizers must scan each card for gaps. | Add an accessible progress bar with the existing numeric label. Distinguish full registration from a completed draw. |
| P2 | The empty dashboard says where events will appear but gives little guidance. | Explain the two paths in one sentence and offer Create an event and Enter invitation code. Add a small illustration. |
| P2 | Profile settings are tucked below the event list. The header says My events while the dashboard says My exchanges. | Use one term throughout. Put profile and security settings in a consistent account menu. |
| P3 | Returning users receive the same generic heading. | Add a short greeting using the chosen display name and a summary of upcoming tasks. Avoid exposing email addresses. |

## 3. Event creation and mobile layout

Evidence from [event form](../frontend/src/events.tsx) and [server validation](../backend/domain.py).

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | The UTC registration date does not tell international participants when registration closes locally. | Show the exact cutoff in the viewer's timezone alongside the UTC rule. Derive it from the end of the selected UTC day. Keep the gift date as a calendar date. |
| P1 | Invalid date combinations are rejected by the server after submission. | Set linked date limits and show inline errors before submit. Keep backend checks. Test midnight and timezone boundaries. |
| P1 | The default display name comes from the email prefix. A user may share an unintended identifier with the group. | Ask users to confirm the name other participants will see before creating or joining. Allow editing in place. |
| P2 | Eight inputs and a long introduction produce a tall mobile form. | Group event details, budget and participants, then review. Test a short single page against three steps. Preserve entries when moving back. |
| P2 | Preset values of USD, 10–30 and 12 participants may be unsuitable for the group. | Remember explicit currency preferences, offer editable presets and explain the participant limit. Consider an optional minimum budget. |
| P2 | The organizer automatically participates. A host who only wants to coordinate cannot opt out. | Offer an organizer-only role if needed. Update membership, draw eligibility, authorization and minimum-size checks together. |
| P2 | A refresh or navigation can discard unfinished edits. | Track unsaved changes, warn before leaving and preserve inputs after recoverable errors. Use authenticated server drafts for private content that must survive reloads. |
| P3 | The mobile header wraps into two rows and pushes the form down. | Use a compact account menu with a visible back action. Test at 320 px and with enlarged text. |

## 4. Event management and recipient privacy

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | The event page combines invitations, admin controls, restrictions, wishlist, reveal and gift tracking. Organizers must scroll to find the relevant task. | Start with an overview and next action. Group Participants, Wishlist, My gift and Settings separately. Keep organizer controls role-restricted on the server. |
| P1 | A revealed name can reappear when a user returns to a tab. The existing page-hide handler does not cover every visibility change. | Clear the revealed recipient from React state on tab hiding, session warning, logout and event changes. Require an explicit new reveal after return. |
| P1 | Full-page refreshes can lose unsaved work. A changed draw also makes old recipient information sensitive. | Refresh only affected data, preserve unrelated drafts and clear the reveal whenever the assignment version changes. Retain the current version check. |
| P2 | The event stage and readiness to draw are spread across multiple sections. | Show Created, Inviting, Ready to draw, Gifting and Complete. List blockers such as too few participants or incompatible restrictions without exposing assignments. |
| P2 | High-impact actions share a long page with routine tasks. | Keep existing confirmations and isolate deletion and leaving under a clearly labeled section. Explain effects on wishlists, invitations and matches. |
| P2 | Your Secret Santa can suggest the identity of the giver, although the action reveals the recipient. | Rename the section My recipient. Use explicit Reveal recipient and Hide recipient controls. |
| P2 | The giver can mark an outgoing gift Received, which can be mistaken for recipient confirmation. | Label the status as self-reported or add a separate recipient confirmation that preserves giver anonymity. |
| P3 | The reveal is a plain text transition despite being the central moment of the experience. | Offer a short optional gift-opening animation, a skip control and reduced-motion support. Keep the privacy reminder and hide action visible. |

## 5. Invitations and onboarding

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | Invitees encounter authentication before seeing the event context. | Explain that an invitation is waiting and preserve the destination through sign-in. If a public preview is desired, make it opt-in and limit it to organizer-approved fields. |
| P1 | A forwarded invitation can remain usable until registration closes or the code rotates. | Add organizer-controlled expiry and regeneration independent of participant removal. Invalidate old codes atomically and explain who can join. |
| P2 | Manual entry expects a 16-character code. Pasting a whole link can fail. | Accept a code or a recognized invitation URL. Parse locally, validate the origin and format, and keep the code out of query strings and analytics. |
| P2 | Copying a link and switching apps takes several steps. | Add native sharing, a WhatsApp option and a locally generated QR code. Keep Copy link as a fallback and require explicit user action to share. |
| P2 | The joined roster alone cannot identify which invited people have yet to respond. | If email invitations are introduced, track sent, joined and expired states separately. Minimize stored addresses and allow reminders to be muted. |

## 6. Wishlist and gift preferences

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | Wishlist edits depend on manual saving and can be lost at expiry. | Show Unsaved, Saving, Saved and Retry states. Save authenticated drafts after edits without letting automatic saves renew the session. |
| P2 | Each idea uses five stacked inputs. Six ideas create a long form. | Collapse completed ideas into editable summaries and expand only the idea being edited. Provide an undo action for removal. |
| P2 | Estimated price exists but the field does not display the event currency. | Show the currency next to the amount and compare it with the event budget. Make price optional. |
| P2 | Participants cannot rank ideas or reorder them explicitly. | Add priority and accessible Move up and Move down actions. Treat drag-and-drop as an extra input method. |
| P2 | Interests, preferred gifts, dislikes and notes exist, but item-specific sizes and colors can be hard to find. | Add optional variants per item. Keep avoidances and dietary restrictions voluntary and explain who can read them. |
| P2 | Private profile preferences and giver-visible wishlist details may be confused. | Label the audience beside each editor. Offer a preview showing exactly what the assigned giver sees. Never copy private profile fields automatically. |
| P3 | Product links have no visual preview or completeness guidance. | Offer an optional image and idea count. Avoid automatic third-party tracking requests. Keep an empty wishlist valid. |

## 7. Visual design and accessibility

Evidence from [homepage](../frontend/src/Home.tsx), [sign-in view](../frontend/src/main.tsx) and [styles](../frontend/src/style.css).

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P2 | Similar panels and button styles give competing actions equal visual weight. | Define primary, secondary, destructive and informational styles. Use one prominent next action per section and pair status colors with text. |
| P2 | The sign-in page repeats Sign In in the header and offers Get Started while users are already authenticating. | Simplify the header. Provide a clear Sign in and Create account switch and explain where the user will go after authentication. |
| P2 | Password fields lack a visibility toggle. | Add a keyboard-accessible Show password button with an announced state. Keep passwords obscured by default. |
| P2 | Loading, empty, error and retry states vary across screens. | Standardize status messages and recovery actions. Move focus to actionable errors and restore it after dialogs close. |
| P2 | The countdown and new dynamic interactions need accessible feedback. | Announce the warning once and key countdown milestones. Avoid reading every second. Test focus order, keyboard operation, zoom and reduced motion. |
| P3 | Desktop authentication uses a narrow card with considerable surrounding space. | Test a wider layout with a short explanation or branded illustration. Keep a simple single column on small screens. |
| P3 | The festive identity is strongest on the landing page. | Reuse the existing palette and typography. Add restrained seasonal artwork to empty states, successful draws and completion screens. |

## 8. Engineering and maintenance

| Priority | Flaw and user impact | Proposed solution |
|---|---|---|
| P1 | Session failure and browser timing races can pass isolated unit tests. | Keep the two-tab Chromium test in CI. Add offline logout, suspended activity, simultaneous renewal and logout, account switching, and the eight-hour boundary. |
| P2 | The large events.tsx module mixes forms, fetching, dashboard, wishlist and organizer behavior. | Extract shared fields, event creation, dashboard, roster, wishlist and reveal into separate modules. Move one feature at a time with its tests. |
| P2 | main.tsx owns routing, authentication forms, session startup and warning UI. | Extract an authentication provider, route guard, login form and session dialog. Retain one timer manager for the app. |
| P2 | service.ts combines network transport, Cognito account operations, cross-tab state and event creation retries. | Separate the API client, authentication service and event client. Keep session invalidation centralized. |
| P2 | Lambda dispatch handles cookies, CSRF, identity verification, session persistence and routing together. | Extract focused functions for each concern. Maintain one protected entry point and an explicit public-route list. Keep the existing Lambda deployment model. |
| P2 | Domain rules for events, participants and invitations are concentrated in one file. | Separate by business operation while preserving transaction boundaries, authorization and version checks. |
| P2 | Session records share one DynamoDB partition key. Concentrated traffic may become a bottleneck. | Measure throttling under realistic load. If necessary, distribute records by digest and use an account index for device management. Test migration and replay rejection. |
| P2 | Static hosting applies no-store to all assets, including versioned files. | Keep sensitive responses uncached. Give content-hashed public scripts, fonts and styles long-lived caching after verifying hosting rule precedence. |
| P2 | Earlier audit reports describe the old bearer-token model and can confuse maintainers. | Mark historical reports with the reviewed version. Link the current session, Cognito, deployment and testing guides from the README. |

## 9. Optional product opportunities

These ideas extend the product. Prioritize them using user feedback and implementation cost.

| User need | Suggested feature | Important constraint |
|---|---|---|
| Remember deadlines | Email reminders, notification preferences and calendar export | Use local times, avoid duplicate reminders and omit private assignments. |
| Run another exchange next year | Duplicate event settings and support recurring groups | Generate new invitations and obtain fresh participation. |
| Avoid repeating a recipient | Optional previous-year exclusion rule | Explain when constraints make a valid draw impossible. |
| Ask about a gift discreetly | Anonymous giver-to-recipient messaging | Plan reporting, blocking, rate limits and identity protection before launch. |
| Personalize an exchange | Event themes, festive artwork and dark mode | Preserve contrast, readable typography and reduced-motion settings. |
| Support more regions | Translations, locale-aware dates and currencies | Keep server rules consistent across languages and timezones. |
| Use the app from a home screen | Installable web app | Cache only public assets. Never serve stale private data after logout. |

## Recommended delivery order

1. **Session reliability.** Fix pending logout, stale activity and revocation. Load-test the session routes and verify the production domain configuration.
2. **Core user journeys.** Make the next action visible, clarify deadlines and display names, and protect revealed recipients and unsaved edits.
3. **Structure and consistency.** Extract shared UI and domain modules as each screen changes. Replace full-page reloads and standardize error recovery.
4. **Product polish.** Improve invitations, wishlist editing and the reveal experience. Validate with a first-time organizer and participants on mobile.
5. **Optional expansion.** Select longer-term features from observed user demand.

## Existing strengths to preserve

Keep the current brand, accessible text labels, private assignments, organizer access limits, pairing exclusions, dropout recovery, transactional writes, Cognito verification, HttpOnly cookies and server-enforced 30-minute timeout. Use the existing [test suite](TESTING_DOCUMENTATION.md) as the regression baseline.
