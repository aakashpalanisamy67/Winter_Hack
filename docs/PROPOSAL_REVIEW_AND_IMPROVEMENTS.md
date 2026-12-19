# Project Proposal Analysis & Improvement Recommendations

This review compares the **Secret Santa, Sorted** project proposal against the actual implementation in this repository (`backend/domain.py`, `backend/matching.py`, `template.yaml`, `README.md`, `docs/PROJECT_OVERVIEW.md`, and `docs/PROJECT_ANALYSIS.md`).

---

## 1. Alignment Gaps Between the Proposal and the Codebase

If judges, mentors, or reviewers inspect both the proposal and the repository, the following discrepancies should be resolved:

- **AWS Services (S3, SNS, EventBridge):**
  - *Proposal (Section 4):* Lists Amazon S3 (image uploads), Amazon SNS (notifications), and Amazon EventBridge (scheduled reminders).
  - *Codebase (`template.yaml`, `docs/PROJECT_OVERVIEW.md`):* These three services are not implemented (`NOT STARTED`), and notifications are currently in-app only.
  - *Action:* Mark S3, SNS, and EventBridge as **Planned / Future Scope** in the proposal, or implement them before final submission.

- **Gift Progress Statuses:**
  - *Proposal (Step 8):* Lists 8 statuses (`Assignment Received`, `Wishlist Viewed`, `Gift Planned`, `Gift Purchased`, `Gift Packed`, `Gift Shipped`, `Gift Delivered`, `Completed`).
  - *Codebase (`backend/domain.py`):* Implements 5 statuses: `Assigned`, `Preparing`, `Ready`, `Sent`, `Received`.
  - *Action:* Update Step 8 to match the 5 implemented statuses, or expand `backend/domain.py` and the frontend if all 8 are required.

- **Previous-Year Restrictions:**
  - *Proposal (Steps 4 & 5):* Implies automatic tracking of previous-year pairings.
  - *Codebase (`docs/PROJECT_OVERVIEW.md`):* Automatic prior-year exclusions are not implemented; they must be entered manually as pairing restrictions.
  - *Action:* Clarify this in the document as **manual prior-year exclusion rules**.

- **Matching Algorithm Terminology:**
  - *Proposal (Step 5):* Mentions "Kuhn algorithm or Hopcroft-Karp algorithm".
  - *Codebase (`backend/matching.py`):* `draw()` uses a randomized DFS augmenting-path bipartite matching (Kuhn's algorithm), and `recover()` uses BFS augmenting-path repair that prioritizes preserving existing cycles.
  - *Action:* State **randomized Kuhn's algorithm + BFS cycle-preserving recovery** for technical accuracy.

- **Cloud Deployment Status:**
  - *Proposal (Section 4):* Presents AWS cloud hosting as active.
  - *Codebase (`README.md`, `docs/PROJECT_OVERVIEW.md`):* Live AWS deployment has not been performed yet; verification so far covers local SQLite/HTTP and mocked/emulated AWS tests.
  - *Action:* Note that the cloud infrastructure is defined in `template.yaml` and `amplify.yml` and ready for staging deployment.

---

## 2. Improvements to the Proposal / Presentation Document

- **Reduce Repetition:** Sections 1, 2, 5, 6, 7, and 8 repeat the same core points (privacy, restrictions, wishlists, dropout recovery). Tighten those sections and use the space for:
  - A simple **System Architecture Diagram** (`React + Amplify -> API Gateway -> Lambda -> DynamoDB + Cognito`).
  - **Concurrency & Data Integrity:** Highlight that DynamoDB writes use atomic `TransactWriteItems` with version checks (`template.yaml`, `docs/PROJECT_ANALYSIS.md`) so stale reveals or concurrent draws cannot corrupt assignments.
- **Document Scale & Privacy Boundaries:** Explicitly mention the **2–50 participant** event limit and acknowledge real-world edge cases (e.g., an already-revealed match cannot be "un-seen" if someone withdraws later, and heavy restrictions in very small groups can allow an organizer to deduce pairings). This demonstrates strong security and engineering maturity.
- **Clarify the Organizer Role:** Note that the organizer also participates in their own event and sees only **aggregate** gift progress counts, never individual pairings.

---

## 3. Technical & Product Improvements for the Project

- **Deploy & Verify on Live AWS:** Live Cognito JWT flows, email verification, CORS, and IAM `TransactWriteItems` enforcement remain unverified on real AWS (`docs/PROJECT_OVERVIEW.md`). Deploying a staging stack via SAM and Amplify is the highest-impact next step.
- **Outbound Dropout Notifications:** Currently, when a match changes after recovery, affected participants only see an in-app notice (`"Your match changed. Reveal again before sending a gift."` in `backend/domain.py`) upon refreshing or reopening the app. Adding email notifications (via SES or SNS) would prevent participants from purchasing a gift for an outdated assignment.
- **One-Click "Repeat Event / Import Last Year's Exclusions":** Allowing an organizer to clone a past event and automatically seed last year's pairings as exclusions would directly fulfill the prior-year restriction goal without manual entry.
- **Organizer Ownership Transfer:** Currently, the organizer cannot leave an event or transfer ownership (`docs/PROJECT_OVERVIEW.md`). Adding ownership transfer avoids stranding an event if the organizer drops out.
