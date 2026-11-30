## Architect's audit

- [ ] Changes follow the existing modular structure; shared contracts are reused instead of duplicated.
- [ ] `FoodItem` and `Coordinates` contracts are updated when their data shape changes.
- [ ] Sensitive values use `expo-secure-store`; no secrets are logged or stored in plaintext.
- [ ] Expo SDK 57 compatibility and native configuration are considered for platform-specific dependencies.
- [ ] `npx expo lint` passes.
- [ ] `npx tsc --noEmit` passes.
- [ ] No credentials, signing keys, or other secrets are included in the change.

## Summary

<!-- Describe the change and any platform-specific behavior. -->
