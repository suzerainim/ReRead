# Optimization & Bug Fix Plan

## 1. TTS Backend Optimization
- [x] Use `Buffer` for faster Base64 encoding in `app/api/tts/route.ts`.
- [ ] Add more granular error reporting for ElevenLabs API limits.

## 2. Frontend Performance
- [ ] Optimize `ReadingView` rendering: Ensure `scrollMode` virtual pages don't re-render entire chapters on every small scroll step.
- [ ] Refactor `MemoizedParagraph` to use a more stable ID for words if possible (though indices are okay as text is static).
- [ ] Reduce the frequency of `setCurrentCharIndex` updates if the change is negligible (already managed by requestAnimationFrame).

## 3. Type Safety (Removing `any`)
- [ ] Define interfaces for `VOICES`, `availableVoices`, and search results in `reading-view.tsx`.
- [ ] Fix implicit `any` in API routes and hooks.

## 4. UI/UX Polishing
- [ ] Ensure "Smooth" tempo mode visual effects are cost-efficient (use `will-change` if needed, though usually not needed for opacity/colors).
- [ ] Fix potential race conditions in auto-reading when switching pages rapidly.

## 5. Deployment Readiness
- [ ] Remove all `console.log` statements from production paths.
- [ ] Check for unused imports.
