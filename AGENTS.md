# Coding Instructions — Niri Glass Studio

- Preserve user Niri configuration; generated rules live in ~/.config/niri/cfg/glass-manager.kdl.
- Keep Niri-specific subprocess calls in niri_glass_studio/niri/.
- Use subprocess argument arrays, never shell strings from user input.
- Validate before applying and write generated configuration atomically.
- Keep UI, services, domain models, persistence, and Niri adapters separated.
