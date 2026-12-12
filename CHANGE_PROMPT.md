# Change Prompt: Rebrand Event to ONE DAY INTRACODATHON 2k26

Replace all references to **NATIONAL LEVEL DEBUGGING 2k26**, **NATIONAL LEVEL CODATHAN 2k26**, and **National Level Codathon / Debugging** across the application UI, configuration, APIs, library helpers, and documentation files with **`ONE DAY INTRACODATHON 2k26`** (and **`One Day IntraCodathon`** in prose).

## Requirements

1. **Event Name Format**
   - Use `ONE DAY INTRACODATHON 2k26` for uppercase titles, badges, headings, alt texts, and default `eventName` values.
   - Use `One Day IntraCodathon` / `One Day IntraCodathon Coding Championship` for taglines and prose descriptions.

2. **App, Config & Library Updates**
   - `config/site.ts`: Update `name` to `"ONE DAY INTRACODATHON 2k26"` and `tagline` to `"One Day IntraCodathon Coding Championship"`.
   - `app/layout.tsx`: Update `metadata.title` and `metadata.description`.
   - `app/loading.tsx`: Update the loading heading (`Summoning ONE DAY INTRACODATHON 2k26`).
   - `app/admin/`:
     - `event/page.tsx`: Update the live-start confirmation prompt.
     - `general-settings/page.tsx`: Update `defaultGeneralSettings.eventName`.
     - `leaderboard/page.tsx`: Update CSV export filename to `intracodathon_2k26_leaderboard_${Date.now()}.csv`.
     - `login/page.tsx`: Update logo `alt` text and staff sign-in subtitle.
     - `rounds/page.tsx`: Update rounds configuration subtitle.
     - `timer-settings/page.tsx`: Update global countdown description.
   - `app/api/admin/stats/route.ts`: Update fallback `eventName`.
   - `app/exam/`:
     - `page.tsx`: Update terminal access heading (`ONE DAY INTRACODATHON 2k26 Terminal Access`).
     - `completed/page.tsx`: Update default completion archive message.
     - `ended/page.tsx`: Update event-ended message.
     - `instructions/page.tsx`: Update default `eventName` state, agreement text fallback, and `g.eventName` normalization regex to convert legacy `NL-`, `NL `, and `NATIONAL LEVEL DEBUGGING/CODATHON/CODATHAN` prefixes to `ONE DAY INTRACODATHON`.
   - `components/`:
     - `magical-loader.tsx`: Update default `subtext`, crest `alt`, and category badge.
     - `navbar.tsx`: Update marquee fallback `eventName`, normalization regexes, and logo `alt`.
     - `site-maintenance-guard.tsx`: Update default `maintenanceMessage` and `eventName` state.
   - `lib/`:
     - `db-store.ts`: Update `defaultMasterConfig` (`event.name`, `event.description`, `examination.title`, `features.maintenanceMessage`, `general.eventName`, `general.heroBadge`, `general.heroDescription`, `general.ctaTitle`), and update `normalizeNl` so stored Firestore configs with legacy `NL-`, `NL `, or `NATIONAL LEVEL DEBUGGING/CODATHON/CODATHAN` prefixes normalize to `ONE DAY INTRACODATHON`.
     - `utils.ts`: Update `generateTrackingId` prefix to `ONE DAY INTRACODATHON 2k26`.
     - `default-questions.ts`: Update hidden test case `q6-h4` input from `"NATIONAL LEVEL CODATHON"` to `"ONE DAY INTRACODATHON"` (preserving the expected vowel count of `"8"`).

3. **Documentation & Text Files**
   - Update `DEBUGGING_CONTEST_RULES.txt`, `DEBUGGING_GRAND_FINALS_CONCEPT_BLUEPRINT.txt`, `PARTICIPANT_RULES.txt`, and `README.md` to replace National Level Debugging/Championship references with `ONE DAY INTRACODATHON 2k26` / `One Day IntraCodathon`.

4. **Verification**
   - Run TypeScript type-checking (`node .\node_modules\typescript\bin\tsc --noEmit`) and verify there are no errors.
   - Confirm no unintended `National Level` or `CODATHAN` references remain in the codebase.
