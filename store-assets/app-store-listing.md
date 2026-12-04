# Apple App Store Connect Listing Guide — Chaitanya Saraswati

- **Bundle Identifier:** `in.cbit.chaitanyasaraswati`
- **Supported Devices:** Universal (iPhone + iPad, iOS 15.0+)
- **Primary Category:** Education
- **Subtitle (<= 30 chars):** CBIT R26 Sem-1 Offline Portal
- **App Store Review Guidelines Readiness:**
  - **Guideline 4.2 (Minimum Functionality):** Ships native iOS `UserDefaults`/SQLite storage, haptic feedback, native QuickLook/FileOpener document integration, offline canvas PDF reader, Local Notifications Pomodoro alerts, 4 interactive STEM simulators, and full offline course packs — works offline out of the box.
  - **Guideline 5.1.1(v) (Account Deletion):** Optional account creation includes one-tap permanent deletion (`Delete Account Permanently` inside Student Account page) cascading across Supabase auth and PostgreSQL tables.
  - **Apple Privacy Manifest (`PrivacyInfo.xcprivacy`):** Declares `NSPrivacyAccessedAPICategoryUserDefaults` (`CA92.1`), `NSPrivacyAccessedAPICategoryFileTimestamp` (`C617.1`), and zero tracking (`NSPrivacyTracking: false`).
- **Support & Privacy URLs:**
  - Privacy Policy: `https://chaitanya-saraswati.vercel.app/legal/privacy-policy.html`
  - Terms of Use: `https://chaitanya-saraswati.vercel.app/legal/terms-of-use.html`
