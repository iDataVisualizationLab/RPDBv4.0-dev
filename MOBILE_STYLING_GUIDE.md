# Mobile Layout Styling Guide

## Color Scheme

The mobile layout maintains consistency with the desktop theme:

### Primary Colors
- **Header Background**: `rgb(20, 55, 90)` to `rgb(30, 65, 100)` (gradient)
- **Primary Text**: `#1f2937` (gray-800)
- **Secondary Text**: `#6b7280` (gray-500)
- **Background**: `#f9fafb` (gray-50)

### Interactive Elements
- **Buttons Hover**: `bg-blue-50` / `bg-gray-100`
- **Active/Selected**: `border-blue-400`
- **Disabled**: `text-gray-400`

### Status Colors (Condition Scores)
- **Very Poor**: `rgb(239, 68, 68)` (red-500)
- **Poor**: `rgb(249, 115, 22)` (orange-500)
- **Fair**: `rgb(234, 179, 8)` (yellow-500)
- **Good**: `rgb(34, 197, 94)` (green-500)
- **Very Good**: `rgb(21, 128, 61)` (green-700)
- **Invalid/No Data**: `rgb(240, 240, 240)` (gray-100)

## Component-Specific Styles

### Card Component
```css
.card-container {
  background: white;
  border-radius: 0.5rem;      /* 8px */
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e5e7eb; /* gray-200 */
  padding: 1rem;              /* 16px */
  margin-bottom: 1rem;        /* 16px */
}

.card-title {
  font-size: 1.125rem;        /* 18px */
  font-weight: bold;
  color: #1f2937;            /* gray-800 */
}

.card-location {
  font-size: 0.875rem;        /* 14px */
  color: #6b7280;            /* gray-500 */
}

.card-metric-label {
  font-size: 0.75rem;         /* 12px */
  font-weight: 600;
  color: #6b7280;            /* gray-500 */
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.card-chart-thumbnail {
  width: 100%;
  height: 6rem;               /* 96px */
  background: #f9fafb;       /* gray-50 */
  border-radius: 0.25rem;    /* 4px */
  border: 1px solid #e5e7eb; /* gray-200 */
  cursor: pointer;
  transition: border-color 0.2s;
}

.card-chart-thumbnail:hover {
  border-color: #60a5fa;     /* blue-400 */
}
```

### MobileLayout Component
```css
.mobile-layout-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f9fafb;       /* gray-50 */
}

.metric-selector-header {
  flex-shrink: 0;
  background: white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border-bottom: 1px solid #e5e7eb;
  padding: 0.75rem 1rem;     /* 12px 16px */
}

.metric-title {
  font-size: 1.125rem;        /* 18px */
  font-weight: bold;
  color: #1f2937;            /* gray-800 */
  text-align: center;
}

.metric-subtitle {
  font-size: 0.75rem;         /* 12px */
  color: #6b7280;            /* gray-500 */
  text-align: center;
}

.arrow-button {
  padding: 0.5rem;           /* 8px */
  color: #6b7280;            /* gray-500 */
  background: transparent;
  border-radius: 0.5rem;     /* 8px */
  transition: background-color 0.2s;
}

.arrow-button:hover {
  background: #f3f4f6;       /* gray-100 */
}

.cards-scroll-container {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;             /* 16px */
}
```

### ChartsView Component
```css
.charts-view-container {
  position: fixed;
  inset: 0;
  background: white;
  z-index: 50;
  display: flex;
  flex-direction: column;
}

.charts-header {
  flex-shrink: 0;
  padding: 0.75rem 1rem;     /* 12px 16px */
  background: linear-gradient(to right, rgb(20, 55, 90), rgb(30, 65, 100));
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.charts-title {
  font-weight: bold;
  font-size: 1.125rem;        /* 18px */
}

.close-all-button {
  padding: 0.25rem 0.75rem;  /* 4px 12px */
  background: rgba(255, 255, 255, 0.2);
  border-radius: 0.25rem;    /* 4px */
  font-size: 0.875rem;       /* 14px */
  transition: background-color 0.2s;
}

.close-all-button:hover {
  background: rgba(255, 255, 255, 0.3);
}

.score-gauges-container {
  flex-shrink: 0;
  padding: 0.75rem;          /* 12px */
  background: #f9fafb;       /* gray-50 */
  overflow-x: auto;
  border-bottom: 1px solid #e5e7eb;
}

.gauge-item {
  width: 11.25rem;           /* 180px */
  height: 6.25rem;           /* 100px */
  flex-shrink: 0;
}

.charts-list-container {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;             /* 16px */
  background: #f9fafb;       /* gray-50 */
}
```

## Touch Interactions

### Tap Targets
All interactive elements maintain minimum tap target size:
```css
.tap-target {
  min-width: 44px;           /* iOS recommendation */
  min-height: 44px;
}
```

### Swipe Gestures
```javascript
// Minimum swipe distance
minSwipeDistance: 50px

// Swipe detection
touchStart: Record initial X position
touchMove:  Track current X position
touchEnd:   Calculate delta
  - If |delta| > minSwipeDistance:
      - delta < 0: Swipe left (next)
      - delta > 0: Swipe right (previous)
```

### Active States
```css
.card:active {
  transform: scale(0.98);
  transition: transform 0.1s;
}

.button:active {
  opacity: 0.8;
}
```

## Typography Scale

```css
/* Headings */
.heading-large {
  font-size: 1.5rem;         /* 24px */
  font-weight: bold;
  line-height: 2rem;         /* 32px */
}

.heading-medium {
  font-size: 1.125rem;       /* 18px */
  font-weight: bold;
  line-height: 1.75rem;      /* 28px */
}

.heading-small {
  font-size: 1rem;           /* 16px */
  font-weight: 600;
  line-height: 1.5rem;       /* 24px */
}

/* Body Text */
.body-large {
  font-size: 1rem;           /* 16px */
  line-height: 1.5rem;       /* 24px */
}

.body-medium {
  font-size: 0.875rem;       /* 14px */
  line-height: 1.25rem;      /* 20px */
}

.body-small {
  font-size: 0.75rem;        /* 12px */
  line-height: 1rem;         /* 16px */
}

/* Labels */
.label {
  font-size: 0.75rem;        /* 12px */
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
```

## Spacing System

Following Tailwind's spacing scale:
```css
--spacing-1: 0.25rem;  /* 4px */
--spacing-2: 0.5rem;   /* 8px */
--spacing-3: 0.75rem;  /* 12px */
--spacing-4: 1rem;     /* 16px */
--spacing-5: 1.25rem;  /* 20px */
--spacing-6: 1.5rem;   /* 24px */
--spacing-8: 2rem;     /* 32px */
--spacing-12: 3rem;    /* 48px */
```

### Common Patterns
- Card padding: `spacing-4` (16px)
- Card gap: `spacing-4` (16px)
- Button padding: `spacing-2` horizontal, `spacing-1` vertical
- Header padding: `spacing-3` vertical, `spacing-4` horizontal

## Shadow System

```css
/* Elevation levels */
.shadow-sm {
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.shadow {
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1),
              0 1px 2px rgba(0, 0, 0, 0.06);
}

.shadow-md {
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1),
              0 2px 4px rgba(0, 0, 0, 0.06);
}

.shadow-lg {
  box-shadow: 0 10px 15px rgba(0, 0, 0, 0.1),
              0 4px 6px rgba(0, 0, 0, 0.05);
}
```

### Usage
- Cards: `shadow-md`
- Buttons: `shadow-sm`
- Headers: `shadow-md`
- Modals: `shadow-lg`

## Border Radius

```css
.rounded-sm {
  border-radius: 0.125rem;   /* 2px */
}

.rounded {
  border-radius: 0.25rem;    /* 4px */
}

.rounded-md {
  border-radius: 0.375rem;   /* 6px */
}

.rounded-lg {
  border-radius: 0.5rem;     /* 8px */
}

.rounded-xl {
  border-radius: 0.75rem;    /* 12px */
}
```

### Usage
- Cards: `rounded-lg` (8px)
- Buttons: `rounded-lg` (8px)
- Inputs: `rounded` (4px)
- Chart containers: `rounded` (4px)

## Animation & Transitions

```css
/* Standard transitions */
.transition-all {
  transition-property: all;
  transition-duration: 200ms;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}

.transition-colors {
  transition-property: background-color, border-color, color;
  transition-duration: 200ms;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
}

/* Loading spinner */
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.animate-spin {
  animation: spin 1s linear infinite;
}
```

## Accessibility

### Focus States
```css
.focusable:focus {
  outline: 2px solid #3b82f6;  /* blue-500 */
  outline-offset: 2px;
}

.focusable:focus:not(:focus-visible) {
  outline: none;
}
```

### Color Contrast
All text maintains WCAG AA compliance:
- Normal text: 4.5:1 contrast ratio
- Large text: 3:1 contrast ratio
- Interactive elements: Clear visual feedback

### Screen Reader Support
```html
<!-- Example: Card component -->
<div role="button" aria-label="View condition score chart for IH 35 in Travis County">
  <!-- Card content -->
</div>

<!-- Example: Swipe hint -->
<p aria-live="polite">
  Showing Condition Score (1 of 5). Swipe left or right to change metric.
</p>
```

## Dark Mode Support (Future)

Prepared for dark mode implementation:
```css
/* Variables for easy theme switching */
:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f9fafb;
  --text-primary: #1f2937;
  --text-secondary: #6b7280;
  --border-color: #e5e7eb;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg-primary: #1f2937;
    --bg-secondary: #111827;
    --text-primary: #f9fafb;
    --text-secondary: #9ca3af;
    --border-color: #374151;
  }
}
```

## Performance Considerations

### CSS Optimization
```css
/* Use transform instead of position for animations */
.card-slide {
  transform: translateX(0);
  transition: transform 0.3s;
}

/* Use will-change for elements that will animate */
.animated-element {
  will-change: transform;
}

/* Use containment for independent components */
.card {
  contain: layout style paint;
}
```

### Lazy Loading Images
```html
<img loading="lazy" src="..." alt="..." />
```

### Hardware Acceleration
```css
.gpu-accelerated {
  transform: translateZ(0);
  backface-visibility: hidden;
}
```
