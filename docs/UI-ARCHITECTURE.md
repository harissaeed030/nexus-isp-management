# NEXUS Enterprise UI Architecture

## Scope
This UI-only enhancement layer standardizes the existing NEXUS frontend without changing application behavior. It is deliberately additive and loaded after the current stylesheets.

## Design tokens
- Brand: deep navy (`#071f35`, `#0b3048`)
- Accent: accessible teal (`#0d9488`, `#14a89a`)
- Surfaces: white cards on a soft neutral canvas
- Typography: retain the existing Manrope / DM Sans stack
- Shape and depth: 8–16px radii with restrained shadows

## Accessibility
- A keyboard-visible skip link targets the main content.
- All keyboard-focusable controls receive a consistent high-visibility focus ring.
- Reduced-motion preferences are respected.
- Forced-colors mode receives explicit focus and active-navigation affordances.
- Form controls retain at least 44px touch targets on mobile.
- Status and live-region content can wrap instead of overflowing.

## Responsive behavior
- Desktop retains the established fixed sidebar and content layout.
- Small screens retain the existing drawer navigation and horizontal table scrolling.
- Customer dialogs are constrained to the dynamic viewport height.
- Topbar status content is constrained on narrow screens.

## Integration and safety
- `assets/css/ui-architect.css` is loaded after the existing CSS files.
- No JavaScript, API routes, authentication/session handling, authorization, payment logic, database schema, or production data is modified.
- Existing CSS classes and DOM contracts are preserved.
- This layer does not add fake metrics or hard-coded operational data.

## Verification checklist
- [ ] Run repository CI and frontend checks after branch push.
- [ ] Verify desktop and narrow Android viewport layouts.
- [ ] Keyboard-test navigation, forms, dialogs, and buttons.
- [ ] Confirm focus visibility and reduced-motion behavior.
- [ ] Confirm sign-in, logout, API requests, and role permissions remain unchanged.
- [ ] Review visual regressions before merge or deployment.

## Rollback
Remove the stylesheet link from `index.html` and delete `assets/css/ui-architect.css`. This rollback is isolated from application data and backend services.
