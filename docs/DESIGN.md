# tany.ai UI/UX Design Document

## Design Philosophy
tany.ai's design prioritizes creating a premium, engaging experience that showcases the owner (Noah) as a professional while making it effortless for visitors to interact with the AI assistant. The interface should feel modern, responsive, and intuitive, balancing aesthetic appeal with functional clarity.

## Visual Identity
- **Styling**: Tailwind CSS v4 via `@tailwindcss/postcss`
- **Typography**: System font stack focusing on a clear, readable hierarchy
- **Colors**: Dark-first design approach ensuring proper contrast ratios in both Dark and Light themes. Theme selection is handled via `next-themes` with system preference detection and stored in a `ta_theme` cookie.
- **Icons**: `lucide-react` icon library for clean, consistent iconography.

## Public Experience (/)
The public-facing landing page serves as an interactive portfolio and gateway to the AI assistant.
- **Interactive AI Chat**: The central feature—a GPT-style chat window where visitors can ask questions. It features distinct chat bubbles for user, tany.ai (assistant), and system messages. Includes command autocomplete and quick reply pills.
- **ServiceGrid**: Displays services using `TiltCard` wrappers for a dynamic feel.
- **PortfolioShowcase**: Projects are displayed with clear tech stack badges.
- **ContactPanel**: A footer component containing contact information and WhatsApp link normalization.

## Admin Experience (/admin/*)
The admin panel is designed for efficient content management and system monitoring.
- **Layout**: Features a responsive sidebar navigation with active state highlights. The `AdminHeader` includes breadcrumbs, a theme toggle, a mobile drawer menu, and a `LogoutButton`.
- **Dashboard**: Overview cards display active skills, services, projects count, and quick navigation links.
- **Content Management**: All content editors use a consistent pattern:
  - List view with sortable rows (drag-and-drop via `@dnd-kit`).
  - Inline edit/create forms with `zod` validation.
  - Optimistic UI updates with rollback on error.
  - Toast notifications via a custom `ToastProvider` context.
- **ImageUploader**: Facilitates direct uploads to Supabase/S3 with previews, MIME validation, and progress indicators.
- **PersonalizationPanel**: Includes a weight slider (0-1), embedding stats, and reindex/reset actions with background job status visibility.
- **AnalyticsDashboard**: Utilizes `Recharts` for interactive charts, date range filters, auto-refresh capabilities, and summary cards.
- **SettingsTheme**: Manages theme preferences and API keys with server-side hashing.

## Component Library
Custom UI primitives are located in `components/admin/ui/`. These include fundamental components such as:
- `Button`
- `Input`
- `Switch`
- `Textarea`

## Animation System
Extensive use of `framer-motion` v11 brings the interface to life:
- **`CursorSpotlight`**: Interactive ambient glow following the cursor.
- **`FloatingAmbientBackground`**: Animated gradient orbs in the background.
- **`BouncyReveal`**: Spring physics entrance animations.
- **`TiltCard`**: 3D perspective tilt on hover for service/project cards.
- **`MagneticButton`**: Buttons that subtly attract toward the cursor.

## Responsive Strategy
- **Mobile-first approach**: Core layouts are designed for mobile devices first.
- The Admin sidebar collapses into a drawer on mobile screens.
- The Chat interface adapts fluidly to the viewport size.
- All interactive elements are appropriately sized for touch targets.

## Accessibility
- **Motion**: `useReducedMotion()` is respected to disable animations for users who prefer reduced motion. All animations also respect `pointer: coarse` media queries.
- **ARIA**: Proper ARIA attributes are applied on all interactive elements.
- **Navigation**: Full keyboard navigation support.
- **Visuals**: High contrast text is maintained across themes.
- **Security**: CSP nonces are used for script security.

## Design Principles
1. **Clarity over cleverness**: Interfaces should be immediately understandable.
2. **Feedback**: Every action should have a clear, immediate reaction (optimistic UI, toasts).
3. **Consistency**: Use the established Component Library patterns for all new features.
4. **Performance**: Animations and interactions should not compromise page load or responsiveness.
