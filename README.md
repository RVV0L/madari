# Madari (مداري)

A personal productivity web app in Arabic: one place for studying, tasks, focus sessions, workouts and learning. It works as an installable PWA on phone and laptop and syncs the same data across devices, including offline.

**Live:** https://madari-6b5d6.web.app

تطبيق ويب شخصي لتنظيم اليوم: المذاكرة، المهام، التركيز، التمارين، والتعلم، بنفس البيانات على الجوال واللابتوب وبدون نت.

<p align="center">
  <img src="screenshots/today.jpg" width="200" alt="Today">
  <img src="screenshots/focus.jpg" width="200" alt="Focus city">
  <img src="screenshots/health.jpg" width="200" alt="Workout">
  <img src="screenshots/all.jpg" width="200" alt="All sections">
</p>

## Features

- **Today view:** the day is ordered around wake-up time (start, focus, middle, workout, wrap-up), plus tomorrow, next week and next month at a glance.
- **Tasks:** priorities, due dates and times, subtasks, and repeating tasks (daily, weekly, monthly) linked to each section.
- **Study:** courses, exams, quizzes and projects with topics and steps; the nearest exam becomes the day's top item automatically.
- **Focus timer:** each completed session builds part of an isometric city drawn in SVG. Leaving the app mid-session breaks the building; the Wake Lock API keeps the screen on.
- **Workout logger:** sets of weight × reps, rest timer, previous numbers and personal bests per exercise, weekly plan and cardio.
- **Progress:** streaks, charts and weekly/monthly reviews.
- **Co-op training tracker:** applications, preparation stages, courses and key dates.
- **English practice:** episode tracking, vocabulary review and streaks.
- **Quick add:** one line in Arabic (e.g. a task with "tomorrow 5pm") is parsed into the right type, date and time.
- Light and dark themes, mobile bottom navigation, right-to-left layout.

## Tech

- Vanilla JavaScript (ES modules), HTML and CSS in a single page, no framework or build step for the UI.
- **PWA:** web app manifest and a service worker that caches the app shell for offline use.
- **Firebase:** Hosting, Authentication (email and password) and Cloud Firestore with a persistent offline cache. Each user's data lives under `users/{uid}`, protected by security rules (`firestore.rules`).
- Writes made offline (for example at the gym) sync when the connection returns; the app never overwrites saved data with defaults when the server can't be reached.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | The whole app: UI, state and logic |
| `fb.js` | Storage layer: Firebase Auth and Firestore behind a small `use("db")` API |
| `sw.js` | Service worker for offline support |
| `manifest.webmanifest` | PWA install settings |
| `firestore.rules` | Per-user data access rules |

## Run your own copy

1. Create a Firebase project and enable Email/Password sign-in and Firestore.
2. `firebase use --add` and pick your project.
3. `firebase deploy`

Firebase Hosting serves the project's config at `/__/firebase/init.json`, so no keys are stored in the repo.
