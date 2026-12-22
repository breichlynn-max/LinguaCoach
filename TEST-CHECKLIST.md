# End-to-end checklist
## Static studio
- Open Learn in each of the five courses. Pass a unit (at least 60%) and check the next unlocks.
- Fail an answer, finish the lesson, review the mistake, then answer correctly.
- Try starter, listening, typing, ordering and multiple-choice exercises.
- Change the daily goal and course; refresh and check separate browser progress.
- Check mobile width and keyboard navigation. If speech is unavailable, use Show meaning.
## Full application (requires local services)
- Build API, migrate a fresh test database, verify Swagger.
- Register, sign in, update profile, sign out; test learner and operator role restrictions.
- Start a scenario, submit a turn with Ollama running; stop Ollama and confirm errors do not crash the page.
- Disconnect the API before submitting; check draft is restored. Do not retry requests with uncertain server outcomes without checking transcript.
- Try repeated clicks on Ask Lina and Complete Session; verify no duplicate submissions.
- Review transcript, corrections, SRS cards and operator analytics.
- Open Learning Studio from learner navigation; test local progress in separate learner accounts.
- Test mobile Expo sign-in and practice using correct LAN API address.
- Test forgot-password email only with your own SMTP configuration.
- Do not run demo cleanup/reset SQL against personal or production data.

## Validation performed for this release
- React production build: passed (using dependencies supplied in the original archive).
- Five Node engine tests: passed.
- DOM interaction smoke test: passed, including four exercise types, unlocking, XP, mistake review, search and language isolation.
- JavaScript module syntax checks: passed.
- Not verified: actual browser rendering/audio, .NET compilation and database migration, Ollama, SMTP, native mobile execution. Test these on the target laptop.

## Elevate release checks
- Confirm a successful legacy login upgrades the password hash without exposing the old value; sign out and sign back in. Older builds cannot use that updated account. Back up the database before testing.
- Test a new user signup and, separately, password reset using SMTP configured on the target.
- Confirm learner defaults to the journey, profile language is loaded and the conversations sidebar opens the original scenario dashboard.
- Repeat native Android and iOS mission completion, error/mistake review, language switching and logout on a real device or simulator.
- Native audio uses text fallback; device progress is separate from web progress.
- Verify a public Pages demo on the /docs branch without API connectivity.

### Elevate validation result
- React production compilation: passed.
- Mobile TypeScript noEmit: passed.
- Expo exports: web, Android Hermes bytecode, and iOS Hermes bytecode all generated successfully.
- Studio automated logic tests and DOM interaction smoke test: passed.
- No executable .NET SDK or actual phone/browser display was available in this build environment. Database authentication, AI, SMTP, and screen rendering on real devices still require local testing.
