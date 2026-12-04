# Progress

Last updated: 2026-12-04 (0.4.16 cont.: opt-in Ask over single entries and notes (find_entries), k18 header fix; 0.4.16: Home rebuilt as a two-column tile grid with nine tiles computed from one HomeSummary, Own & owe folds to the split; 0.4.15: self-transfers in k5 with From and To, move rows named by account; 0.4.14: Paid from lists accounts only (no payment method), Day by day first with money-in bars, descriptions added from spend notifications, k31 "This spend"; 0.4.13: plain-words month card on Summary, compact Home month; 0.4.12: card billing cycle with Mark paid, Home shows card bill and this cycle apart, faster reading with a 4 s AI cap, category buttons on every spend notification, MATCHED tag removed; 0.4.11: slice mails read from Gmail notifications (payee from "To ... RRN", footer address ignored), notifications still in the shade read when the listener connects; 0.4.10: payments read while the app is closed (missing WAKE_LOCK fixed), one notification per new spend titled with the account and amount, two category buttons and More (k31, new screen), phone keyboard for amounts in k5; 0.4.9: reading keeps running while the app is closed, through a foreground service with a quiet "Reading your payments" notification; 0.4.8: chart scrub and axes, AI reads every message, open-pot goals on Home, Aug-Oct history imported; 0.4.7: payment notifications read alongside SMS, per-row Paid with in k8, optional categories, daily 1M chart, goal money nested under its account in k10, self-closing delete snackbar, all goals on Home). Update with every meaningful change, together with worklog.md.

## Milestones

```mermaid
flowchart LR
    M0[M0 Docs and repo] --> M1[M1 Foundation and theme]
    M1 --> M2[M2 Shared components]
    M2 --> M3[M3 Home]
    M2 --> M4[M4 Money]
    M2 --> M5[M5 Goals and You]
    M1 --> M6[M6 Backend and Docker]
    M6 --> M7[M7 Sync client]
    M4 --> M8[M8 Native Android modules]
    M3 --> M9[M9 Polish and accessibility]
    M5 --> M9
    M7 --> M9
    M8 --> M9
```

- [x] M0 Docs and repo: CLAUDE.md, docs set, repo layout
- [x] M1 Frontend foundation and theme: Expo project, TypeScript strict, oklch conversion, khataPalette, Paper theme adapter, fonts, i18n, navigation shell, sample data
- [x] M2 Shared components: charts (NetWorthChart, OwnOweBar, AllocationBar, DailyBars, PairedBarChart), SegmentedProgress, MonthStrip, AmountKeypad, ReorderableList, NumberStepper, AvatarStack, ChartTooltip, Banner, skeleton
- [x] M3 Home screens: k21, k22, k1, k2, k18
- [x] M4 Money screens: k3, k4, k5, k6, k7, k8, k9, k19, k27, k28 and the reconcile lib
- [x] M5 Goals and You screens: k12, k13, k14, k23, k10, k11, k15, k16, k17, k24
- [x] M6 Backend and Docker: API from backend.md, SQLite storage, cap, tests, Dockerfile, compose
- [x] M7 Sync client (done and wired into k25, k26): Argon2id and XChaCha20-Poly1305, push and pull with baseVersion, k25, k26, k9 conflict reuse
- [x] M8 Native Android modules (written, not compiled in this sandbox): SMS and notification reader, share intent, Material You dynamic colour, keystore and biometrics, launcher shortcut
- [x] MCP server for Claude (mcp/): read-only tools over the decrypted backup; backend MAX_ACCOUNTS sign-up lock
- [ ] M9 Polish and accessibility (lock, profile, art, icons, assets done; device checks and TalkBack audit pending)
- [x] App gaps (TS): k24 rows (Ask history, NPS NAV address, Wi-Fi only models), pending ingest conflicts sheet and k4 banner, cleanOcr in k7, AI insight text on Home, background unload, wallpaper re-read on foreground (real network probe still to wire)

## App services (done)

src/services provides the provider, reactive query hooks, NAV refresh, advisor and sync factories. Screens are not wired yet.

## Next steps

1. Land the frontend foundation (M1) with theme tests against the design-system hex table.
2. Land the backend skeleton with register, blobs and health, plus its Dockerfile (M6).
3. Run the backend demo (`npm run demo`) against the Docker image once a daemon is available.
4. Fill the Latest results table in testing.md after the first green runs.
5. Decide device enrolment for sync (second phone getting a token) before M7.

## Blockers and risks

| Item | Impact | Plan |
|---|---|---|
| Android SDK unreachable in the sandbox | Cannot build or run the app here | Rely on Jest, typecheck and lint here; verify on a real device later |
| Docker daemon unavailable in the sandbox | Cannot build or run the image here | Test backend as a Node process; validate the image with `npm run demo` against a running container |
| Fonts (Young Serif, Figtree) not yet bundled | Typography falls back to system fonts | Add font files via expo-font; keep fallbacks |
| Material You native module | Third-party module or small local module, needs a device | Warm fallback palette is always available; record choice in decisions.md |
| SQLCipher library choice | Affects native build and migrations | Pick between op-sqlite and expo-sqlite with SQLCipher in M1 |
| Illustrations and India-specific icons are first-pass in-house drawings (12 scenes, 25 icons) | Commission final art to replace them; the components keep the same props | Open questions 3 in CLAUDE.md |
| Hosting and free cap for Bacchat Cloud | Policy not fixed | Default 500 MB per account; self-hosting supported |

## Screen status summary

The per-screen table is in [screens.md](screens.md) (29 rows including the debug galleries k20 and k29). Rolled up here.

| Group | Screens | Todo | In progress | Done |
|---|---|---|---|---|
| Start | k21, k22 | 2 | 0 | 0 |
| Home | k1, k2, k18 | 3 | 0 | 0 |
| Money | k3, k4, k5, k6, k7, k8, k9, k19, k27, k28 | 10 | 0 | 0 |
| Goals | k12, k13, k14 | 3 | 0 | 0 |
| You | k23, k10, k11, k15, k16, k17, k24, k25, k26 | 9 | 0 | 0 |
| Debug | k20, k29 | 2 | 0 | 0 |


## AI engine (cloud key, on-device model, both)

| Item | Status | Notes |
|---|---|---|
| Provider layer (Anthropic, OpenAI-compatible, on-device) | Done in TypeScript | Mocked fetch and native in tests |
| Router, modes, per-feature overrides, consent gate | Done | Default mode cloud keeps existing advisor behaviour |
| Redaction before cloud, verified, never logged | Done | Tested |
| Hybrid extraction and category suggestions | Done | Rules first, validated model reading, wired into ingestService |
| Settings AI section and model manager | Done | |
| Ask shows which engine answered | Done | Caption under each answer |
| Ask reads entries and notes (opt-in) | Done | k24 switch, find_entries tool |
| On-device engine (llama.rn) | Wired, not run | Needs a device build and a downloaded model |
| Model URLs and checksums | Placeholders | Pin before release |
