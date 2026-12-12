# Theme, Color & Style Specification

Use this exact **Wizarding World / Hogwarts Dark Prestige** theme, color palette, typography, and component styling.

---

## 1. Color Palette & CSS Variables (`:root`)

```css
:root {
  --ww-bg-void: #06070a;
  --ww-bg-surface: #0c0e15;
  --ww-bg-elevated: #131722;
  --ww-bg-card: #0f121cc7;
  --ww-bg-card-hover: #161b2aeb;
  --ww-gold-primary: #c5a059;
  --ww-gold-bright: #e7ca7a;
  --ww-gold-light: #fff2cc;
  --ww-gold-dark: #785e2b;
  --ww-gold-border: #c5a05947;
  --ww-gold-glow: #e7ca7a59;
  --ww-gryffindor-red: #740001;
  --ww-gryffindor-gold: #d3a625;
  --ww-slytherin-green: #1a472a;
  --ww-slytherin-silver: #aaa;
  --ww-ravenclaw-blue: #0e1a40;
  --ww-ravenclaw-bronze: #946b2d;
  --ww-hufflepuff-yellow: #ecb939;
  --ww-hufflepuff-black: #372e29;

  --background: var(--ww-bg-void);
  --foreground: #e6e8ed;
}
```

### Tailwind Extended Colors (`tailwind.config.ts`)
- **`ww`**:
  - `void`: `#06070a`
  - `surface`: `#0c0e15`
  - `elevated`: `#131722`
  - `card`: `rgba(15, 18, 28, 0.78)`
  - `card-hover`: `rgba(22, 27, 42, 0.92)`
  - `gold`: `#c5a059`
  - `gold-bright`: `#e7ca7a`
  - `gold-light`: `#fff2cc`
  - `gold-dark`: `#785e2b`
  - `gold-border`: `rgba(197, 160, 89, 0.28)`
  - `gold-glow`: `rgba(231, 202, 122, 0.35)`
- **`brand`**:
  - `50`: `#fff8e6`, `100`: `#fff2cc`, `200`: `#fae8b4`, `300`: `#e7ca7a`, `400`: `#d3a625`, `500`: `#c5a059`, `600`: `#9e7832`, `700`: `#785e2b`, `800`: `#3d3118`, `900`: `#06070a`
- **`navy`**:
  - `800`: `#131722`, `850`: `#0f121c`, `900`: `#0c0e15`, `950`: `#06070a`
- **`houses`**:
  - `gryffindor`: `{ red: "#740001", gold: "#d3a625" }`
  - `slytherin`: `{ green: "#1a472a", silver: "#aaaaaa" }`
  - `ravenclaw`: `{ blue: "#0e1a40", bronze: "#946b2d" }`
  - `hufflepuff`: `{ yellow: "#ecb939", black: "#372e29" }`

---

## 2. Typography

- **Google Fonts Import**:
  ```css
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;800;900&family=Cinzel+Decorative:wght@700;900&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=UnifrakturMaguntia&family=MedievalSharp&family=Inter:wght@300;400;500;600;700&display=swap');
  ```
- **Font Families**:
  - `cinzel`: `['Cinzel', 'Georgia', 'serif']` (`.font-cinzel`) — headings, buttons, badges, uppercase tracking
  - `cinzel-decorative`: `['Cinzel Decorative', 'Cinzel', 'Georgia', 'serif']` (`.font-cinzel-decorative`, `.hp-section-title`)
  - `medieval`: `['UnifrakturMaguntia', 'Cinzel Decorative', 'cursive']` (`.font-medieval`)
  - `playfair`: `['Playfair Display', 'Georgia', 'serif']` (`.font-playfair`)
  - `sans`: `['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif']`
  - `mono`: `['var(--font-geist-mono)', 'Fira Code', 'Courier New', 'monospace']`
- **Base Body Styling**:
  - Background `#06070a`, text `#e6e8ed`, `letter-spacing: 0.2px`, `scroll-behavior: smooth`, `min-height: 100vh`.
- **Title & Badge Helpers**:
  - `.hp-title-font`: `UnifrakturMaguntia`, vertical gold gradient (`#fff4b0 0% -> #ffd700 25% -> #c5a059 55% -> #8b6914 80% -> #ffd700 100%`), `filter: drop-shadow(1px 3px 6px rgba(0, 0, 0, 0.9))`.
  - `.ww-gold-title` / `.gold-gradient-text`: `linear-gradient(135deg, #ffffff 0%, #fae8b4 30%, #c5a059 70%, #9e7832 100%)`, `text-shadow: 0 0 35px rgba(197, 160, 89, 0.3)`.
  - `.ww-silver-title`: `linear-gradient(135deg, #fff 0%, #e2e8f0 50%, #94a3b8 100%)`.
  - `.ww-category-badge`: `Cinzel`, `10.5px`, `font-weight: 700`, `letter-spacing: 2.2px`, uppercase, `#e7ca7a` text, `1px solid #c5a059` bottom border.

---

## 3. Component Styles

- **Glassmorphic Cards (`.ww-card`)**:
  - Background `#0f121cc7`, `backdrop-filter: blur(16px)`, `1px solid #c5a05947`, `border-radius: 4px` (or `rounded-2xl` on unified panels), `1px` top-edge gold shimmer (`::before`).
  - Hover: `#161b2aeb`, border `#e7ca7a8c`, `translateY(-4px)`, `box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7), 0 0 30px rgba(197, 160, 89, 0.18)`.
- **Primary Button (`.btn-ww-primary`)**:
  - Background `linear-gradient(135deg, #9e7832 0%, #c5a059 50%, #e7ca7a 100%)`, text `#0b0c10`, `Cinzel` `13px` `font-weight: 800`, uppercase, `letter-spacing: 1.8px`, `border: 1px solid #ffe89e`, `border-radius: 2px`, `padding: 14px 34px`, `box-shadow: 0 4px 25px rgba(197, 160, 89, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.6)`.
  - Hover: `translateY(-2px)`, `box-shadow: 0 8px 30px rgba(231, 202, 122, 0.55), inset 0 1px 2px rgba(255, 255, 255, 0.8)`.
- **Secondary Button (`.btn-ww-secondary`)**:
  - Background `rgba(11, 13, 20, 0.85)`, `backdrop-filter: blur(10px)`, text `#f1f5f9`, `Cinzel` `13px` `font-weight: 700`, uppercase, `letter-spacing: 1.8px`, `border: 1px solid #c5a05947`, `border-radius: 2px`, `padding: 14px 28px`.
  - Hover: border `#e7ca7a`, background `rgba(197, 160, 89, 0.12)`, `translateY(-2px)`, `box-shadow: 0 0 20px rgba(197, 160, 89, 0.25)`.
- **Inputs, Selects & Textareas**:
  - Background `#0c0e15`, text `#ffffff`, border `1px solid rgba(197, 160, 89, 0.4)`, `accent-color: #ffd700`, placeholder `#64748b`.
  - Focus: background `#131722`, border `#ffd700`, `box-shadow: 0 0 10px rgba(255, 215, 0, 0.25)`.
- **Parchment / Certificate (`.parchment-scroll`, `.ww-ticket`)**:
  - Background `#fbf5e6` with subtle gold radial gradients, text `#1a1612`, `3px double #8c6d3b` outer border, `1px dashed #8c6d3b` inner inset (`6px`), `border-radius: 12px`, `box-shadow: 0 15px 45px rgba(0, 0, 0, 0.75), inset 0 0 50px rgba(197, 160, 89, 0.25)`.
- **Custom Scrollbars**:
  - `7px` width/height, `#06070a` track, `#3d3118` thumb with `1px solid #c5a05947` border (`#c5a059` on hover).

---

## 4. Shadows & Keyframe Animations

- **Shadows**:
  - `gold-sm`: `0 0 15px rgba(197, 160, 89, 0.2)`
  - `gold-md`: `0 4px 25px rgba(197, 160, 89, 0.35)`
  - `gold-lg`: `0 8px 30px rgba(231, 202, 122, 0.55)`
- **Animations**:
  - `emberRise` (`.ember-particle`): Rising golden glowing particles (`#fff7c2` → `gold` → `rgba(255, 140, 0, 0.4)`).
  - `mistDrift` (`.animate-mist`): `20s ease-in-out infinite` horizontal atmospheric drift.
  - `owl-scroll` (`.owl-ticker-track`): `40s linear infinite` horizontal marquee (pauses on hover).
  - `modalPopIn` (`.animate-modal-pop`) & `fadeInOverlay` (`.animate-fadeInOverlay`).
  - `candleFloat`, `auroraPulse`, and `runeTwinkle`.
