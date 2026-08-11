# tany.ai Design Document

This document captures the UI/UX design decisions, component architecture, and visual patterns implemented in the tany.ai frontend.

---

## 1. Design Philosophy

tany.ai's interface serves two audiences with different goals:

- **Visitors (public homepage):** Should feel premium, engaging, and trustworthy — like talking to a sophisticated professional. Heavy use of motion, ambient effects, and polish.
- **Admins (dashboard):** Should feel efficient, familiar, and reliable — like a well-organized content management tool. Minimal decoration, clear feedback, functional density.

### Principles

1. **Clarity over cleverness** — interfaces are immediately understandable.
2. **Feedback on every action** — optimistic UI, toast notifications, loading skeletons.
3. **Consistency** — all admin pages use the same Component Library patterns.
4. **Performance** — animations never compromise page load or responsiveness.
5. **Accessibility** — respect `prefers-reduced-motion`, provide ARIA labels, support keyboard navigation.

---

## 2. Visual Identity

### Typography

Two Google Fonts loaded via Next.js font optimization in [`app/layout.tsx`](../frontend/app/layout.tsx):

| Purpose | Font | CSS Variable |
|---|---|---|
| Headings / Display | Plus Jakarta Sans | `--font-display` |
| Body / UI | Inter | `--font-body` |

### Color System (HSL Design Tokens)

Defined in [`globals.css`](../frontend/app/globals.css) using Tailwind CSS v4's `@theme inline` with HSL CSS custom properties:

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--background` | `0 0% 100%` | `230 35% 8%` | Page background |
| `--foreground` | `230 35% 10%` | `0 0% 95%` | Primary text |
| `--card` | `0 0% 100%` | `232 35% 12%` | Card surfaces |
| `--primary` | `248 72% 60%` | `248 72% 60%` | Indigo — CTAs, links |
| `--accent` | `188 76% 56%` | `188 76% 56%` | Cyan — secondary actions |
| `--destructive` | `0 84% 60%` | `0 84% 60%` | Red — danger/delete |
| `--muted` | `210 15% 95%` | `230 25% 18%` | Subdued backgrounds |
| `--border` | `210 15% 90%` | `230 25% 22%` | Borders and dividers |

### Theming

- Dark/Light/System mode via `next-themes` with `ThemeProvider`.
- Theme preference stored in `ta_theme` cookie for SSR consistency.
- Admin panel has its own `AdminThemeProvider` that syncs with the cookie.
- Toggled via `ThemeToggle` component in the admin header.

### Iconography

- **Lucide React** (`lucide-react`) for all icons — clean, consistent line icons.
- No custom icon sprites or SVG icon systems.

---

## 3. Public Experience

### Homepage (`/`)

Server-rendered page that preloads the knowledge base. Components cascade with scroll-triggered animations:

1. **Hero Section** — Owner's name, title, bio, location badge, active status indicator, and magnetic CTA buttons.
2. **Chat Widget** ([`ChatWindow`](../frontend/components/chat/ChatWindow.tsx)) — The central interaction. Features:
   - Personalized introduction snippet built from knowledge base
   - Quick-reply prompt pills based on available services
   - Typing indicator (3 pulsing dots)
   - Knowledge skeleton loading state
   - Slash commands (`/pricing`, `/lead`, `/timeline`)
   - Auto-scrolling message container
3. **Service Grid** ([`ServiceGrid`](../frontend/components/home/ServiceGrid.tsx)) — Service cards with price ranges, wrapped in `TiltCard` for 3D hover effects.
4. **Portfolio Showcase** ([`PortfolioShowcase`](../frontend/components/home/PortfolioShowcase.tsx)) — Featured project cards with tech stack badges and case study links.
5. **Contact Panel** ([`ContactPanel`](../frontend/components/home/ContactPanel.tsx)) — Fixed bottom-right widget with email and WhatsApp links (phone numbers auto-normalized to `wa.me` format).

### Visual Effects

| Component | Effect | Disabled When |
|---|---|---|
| [`CursorSpotlight`](../frontend/components/ui/CursorSpotlight.tsx) | Dual-ring spotlight following the cursor with scale on hoverable elements | Touch screen, `prefers-reduced-motion`, `pointer: coarse` |
| [`FloatingAmbientBackground`](../frontend/components/ui/FloatingAmbientBackground.tsx) | Animated gradient orbs floating in the page background | `prefers-reduced-motion` |
| [`TiltCard`](../frontend/components/ui/TiltCard.tsx) | 3D perspective tilt on hover with dynamic light shine overlay | Mobile, `pointer: coarse` |
| [`BouncyReveal`](../frontend/components/ui/BouncyReveal.tsx) | Scroll-triggered entrance animations using Framer Motion spring physics | `prefers-reduced-motion` |
| [`MagneticButton`](../frontend/components/ui/MagneticButton.tsx) | Button subtly attracts toward cursor position on hover | Touch screen |

---

## 4. Admin Panel Experience

### Layout

- **Desktop:** Persistent left sidebar (`w-64`) with active state indicator + top header.
- **Mobile/Tablet:** Top header bar with hamburger menu opening a slide-over drawer.
- Navigation items defined in `ADMIN_NAV_ITEMS` array.
- Skip-to-content link for accessibility.

### Admin Pages

| Page | Component | Key Interactions |
|---|---|---|
| Dashboard (`/admin`) | `AdminDashboardPage` | Overview cards with skill/service/project counts |
| Profile (`/admin/profile`) | `ProfileForm` | React Hook Form + Zod validation, image upload for avatar |
| Skills (`/admin/skills`) | `SkillsManager` | Inline add, drag-drop reorder, arrow buttons, delete with confirmation |
| Services (`/admin/services`) | `ServicesManager` | CRUD modal, price min/max, duration, active toggle, drag-drop reorder |
| Projects (`/admin/projects`) | `ProjectsManager` | CRUD modal, tech stack array, image upload, featured toggle, drag-drop reorder |
| Integrations (`/admin/integrations`) | `ExternalIntegrationView` | Sync trigger button, item visibility toggles, status indicators |
| Personalization (`/admin/personalization`) | `PersonalizationPanel` | Weight slider (0–1), embedding stats, reindex/reset actions |
| Analytics (`/admin/analytics`) | `AnalyticsDashboard` | Recharts (Line, Pie, Bar), time range filters, 5-min auto-refresh |
| Settings (`/admin/settings`) | `ApiKeysForm` + `SettingsTheme` | API key management (hashed display), theme preference |

---

## 5. Component Library

Located in `components/admin/ui/`:

### Button

```tsx
<Button variant="primary" size="md">Save</Button>
```

| Prop | Values | Default |
|---|---|---|
| `variant` | `"primary"`, `"secondary"`, `"ghost"`, `"danger"` | `"primary"` |
| `size` | `"sm"`, `"md"` | `"md"` |

### Input

```tsx
<Input invalid={!!errors.name} placeholder="Enter name" />
```

Styled text input with red border in error state via `invalid` prop.

### Textarea

```tsx
<Textarea invalid={!!errors.bio} rows={4} />
```

Multi-line input following the same error pattern as `Input`.

### Switch

```tsx
<Switch checked={isActive} onChange={handleToggle} disabled={isLoading} />
```

Toggle component for boolean values (service active, item visibility).

### ImageUploader

```tsx
<ImageUploader value={imageUrl} onChange={setImageUrl} accept="image/*" />
```

- XHR upload with real-time progress bar.
- Drag-and-drop file selection.
- Instant client preview via `URL.createObjectURL`.
- Error state with retry button.
- Fallback text input for direct CDN URL entry.

### Toast System

`ToastProvider` context wraps the admin layout. Components call `useToast()` to show auto-dismissing notifications:

```tsx
const toast = useToast();
toast({ type: 'success', message: 'Changes saved' });
```

Types: `success`, `error`, `warning`, `info`.

---

## 6. Interaction Patterns

### Drag-and-Drop Reordering

Implemented with `@dnd-kit/core` and `@dnd-kit/sortable`:

1. User drags an item (skill, service, or project).
2. UI optimistically reorders the list.
3. Server Action calls the reorder API endpoint.
4. **On success:** Cache is invalidated; next KB fetch returns updated order.
5. **On failure:** UI rolls back to previous order; error toast shown.

### Optimistic Updates

All toggle and reorder operations use optimistic UI:
- Immediate visual feedback before server confirmation.
- Automatic rollback on API failure.
- Toast notification explains the failure.

### Form Submission (ActionResult Pattern)

All Server Actions return `ActionResult<T>`:
```typescript
type ActionResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string; fieldErrors?: Record<string, string> };
```

Components render field-level errors from `fieldErrors` and general errors from `error`.

### Background Job Status

Long-running operations (reindex, sync) return a `jobId`. The UI polls `GET /api/admin/jobs/:id` and shows status (queued → running → succeeded/failed).

---

## 7. Responsive Design Strategy

- **Mobile-first Tailwind** — breakpoints: `sm:`, `md:`, `lg:`, `xl:`.
- **Grid adaptation:** `sm:grid-cols-2`, `lg:grid-cols-3`, `xl:grid-cols-4`.
- **Admin sidebar:** Collapses into a drawer on `< lg` screens.
- **Chat widget:** Adapts fluidly from full-width mobile to constrained desktop panel.
- **Touch targets:** All interactive elements sized ≥ 44px for touch accessibility.

---

## 8. Accessibility

| Area | Implementation |
|---|---|
| Skip Navigation | `<a href="#admin-main" className="sr-only focus:not-sr-only...">` |
| ARIA | `aria-label`, `role="alert"`, `aria-live="polite"` on dynamic content |
| Reduced Motion | Framer Motion's `useReducedMotion()` disables heavy animations |
| Pointer Detection | `(pointer: coarse)` media query disables 3D tilt and cursor spotlight on touch |
| Keyboard | Full keyboard navigation support for admin forms and navigation |
| Contrast | High contrast text maintained across both light and dark themes |
| CSP | Cryptographic nonces for script security via middleware |

---

## 9. CSS Architecture

### Tailwind CSS v4

Configured in `globals.css` using the new v4 syntax:

```css
@import "tailwindcss";

@theme inline {
  --color-background: hsl(var(--background));
  --color-foreground: hsl(var(--foreground));
  /* ... token mapping ... */
}
```

### Glassmorphism Classes

- `.surface-card` — Glassmorphic card: `backdrop-filter: blur(18px)` with linear gradient from `--card-glass`.
- `.btn-accent` — Linear gradient button from indigo → cyan with glowing drop-shadow.
- `.text-gradient` — Gradient text via `background-clip: text`.

### Utility Usage

- `clsx` for conditional class composition.
- No CSS modules or styled-components — everything is Tailwind utilities + CSS custom properties.
- PostCSS via `@tailwindcss/postcss` plugin.

---

## 10. Data Visualization

The Analytics Dashboard uses **Recharts 3.3** with these chart types:

| Chart | Purpose | Data Source |
|---|---|---|
| LineChart | Daily chat volume vs. success rate over time | `analytics/summary` |
| PieChart | Usage and success breakdown by AI provider | `analytics/summary` |
| BarChart | Daily conversion and lead counts | `analytics/leads` |

Formatting utilities in `analytics/utils.ts` handle latency display (ms → s), percentage formatting, and date formatting.

Auto-refresh interval: 5 minutes.
