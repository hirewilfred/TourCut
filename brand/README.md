# TourCut brand

Source of truth: [`tourcut-brand-guide.png`](./tourcut-brand-guide.png). Use it for all TourCut UI, marketing and video work.

## Logo

- **Mark:** a house outline with a coral play button inside, a coral swoosh orbiting it, and camera-viewfinder corner brackets.
- **Wordmark:** "Tour" in navy (or white on dark backgrounds) and "cut" in coral, set in Montserrat Bold.
- **Variations:** full colour on light, reversed on navy, and single-colour black.
- **In code:** `components/brand-logo.tsx` exports `LogoMark` and `BrandLogo`. The house and brackets use `currentColor`, so the mark turns white on navy and navy on light backgrounds. The coral parts stay fixed.
- **App icon:** `app/icon.svg` (navy rounded square). A copy is in `tourcut-app-icon-navy.svg`.

## Colours

| Name  | Hex       | Tailwind token | Use                                         |
| ----- | --------- | -------------- | ------------------------------------------- |
| Navy  | `#0B2540` | `navy`         | Primary brand colour, panels, dark surfaces |
| Coral | `#FF4D4D` | `coral`        | Accent, CTAs, "cut" in the wordmark          |
| Aqua  | `#00C2B8` | `aqua`         | Secondary accent, success / ready states    |
| Sand  | `#F5EDE1` | `sand`         | Warm light backgrounds                      |
| Mist  | `#E6E8EB` | `mist`         | Light neutral; secondary text on navy       |
| White | `#FFFFFF` | `white`        | Primary text on navy, light backgrounds     |

These UI shades are derived from the core palette and defined in `app/globals.css`:

- `navy-deep` `#071B2F`: page background
- `navy-line` `#1E3D5C`: borders on navy
- `coral-light` `#FF7A70`: coral hover state
- `fog` `#93A3B8`: tertiary text

Two functional status colours are not brand accents: `amber` `#F5B84D` (in progress) and `danger` `#FF8A80` (errors).

### Contrast (WCAG 2.1)

| Pairing                           | Ratio  | Result                       |
| --------------------------------- | ------ | ---------------------------- |
| Coral text on navy-deep           | 5.3:1  | AA                           |
| Aqua text on navy-deep            | 7.8:1  | AA                           |
| Mist text on navy-deep            | 14.2:1 | AAA                          |
| Navy-deep text on a coral button  | 5.3:1  | AA (use this for buttons)    |
| White text on a coral button      | 3.3:1  | Large text and icons only    |

## Typography

Montserrat in Bold, SemiBold, Medium and Regular, loaded with `next/font/google` in `app/layout.tsx`. Headings use `font-display font-bold`.

## Graphic elements

The coral swoosh, the viewfinder corner brackets and the coral play triangle.

## Imagery

Warm, golden-hour or dusk luxury rental interiors and exteriors, lakeside decks, and drone shots.
