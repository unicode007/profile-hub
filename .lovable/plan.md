# Standalone Restaurant POS Login and GST

## What will be built
- Protect `/restaurant-pos` with the existing email/password sign-in and open the shared Restaurant POS after successful login.
- Read and show the signed-in user's existing profile details (name, email, phone, department, and avatar when present); do not create a second role or profile system.
- Replace the fixed 18% tax with configurable Food and Beverage rates, defaulting to 2.5% CGST + 2.5% SGST each. Keep alcohol exempt as currently classified.
- Show the tax split in the live order, payment summary, and printed bill. Snapshot rates on order items so changing future settings cannot rewrite existing bills.
- Keep the existing embedded `/app/restaurant` screen on the same shared POS and tax helper.

## Technical details
- Persist the standalone POS rate settings in the browser, matching the current demo-data behavior; do not add database tables or claim orders are cloud-persisted.
- Use the existing protected `profiles` table for signed-in profile reads, and fall back safely to Auth account details if a profile is unavailable.
- Add focused tests for the requested 2.5% + 2.5% calculation and tax snapshots; verify the standalone login-to-POS path and bill UI.
- Set app-specific document and social metadata as required for the project.
