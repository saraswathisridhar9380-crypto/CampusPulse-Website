# CampusPulse – Smart Campus Crowd Monitoring System

## Run the project
1. Extract the ZIP file.
2. Open `index.html` in a modern browser, or use VS Code Live Server.
3. Internet access is required for Google Fonts, QR-code generation, and Chart.js (the core check-in demo works without these libraries).

## Included features
- Dashboard with five campus locations.
- Location detail pages and unique QR codes:
  - Canteen: C01
  - Library: L02
  - Classrooms: CL03
  - Parking Area: P04
  - Main Entrance: ME05
- Nickname-based check-in and check-out.
- One active check-in per nickname within this browser's local data.
- 30-minute expiry and presence reconfirmation.
- Crowd heatmap, analytics and event history.
- Responsive pastel theme.

## Important demo limitations
This is a front-end demonstration. It stores data in `localStorage`, so counts are shared only by tabs/windows using the same browser profile on the same device. It is NOT a real multi-student, multi-device live system. For deployment across students' phones, connect a backend such as Firebase or Supabase and enforce check-in uniqueness and expiry on the server. A QR code opens the relevant location route; it does not automatically check a student in.

The QR codes are generated from the current page URL. When hosting the site, each QR code will point to the hosted URL. If opened directly from a local file, the QR code will point to that local file path and will not work on another device.

## Data reset
To reset demo data, open browser developer tools > Application/Storage > Local Storage and delete the `campuspulse_demo_v1` key.
