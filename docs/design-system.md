# Design system

Tokens live in `packages/ui/src/tokens.css`. Tailwind's default palette and radii are removed, so
a colour outside this list cannot be used by accident. Run `npm run storybook` to see components.

## Colour

| Token          | Value     | Use                                          |
| -------------- | --------- | -------------------------------------------- |
| `primary`      | `#126B63` | Main actions                                 |
| `primary-dark` | `#0B4F49` | Navigation, links                            |
| `ink`          | `#182C3A` | Text                                         |
| `accent`       | `#BCE784` | Current page, stitching; never text on white |
| `canvas`       | `#F5F7F6` | Page background                              |
| `surface`      | `#FFFFFF` | Cards and fields                             |
| `line`         | `#DCE5E1` | Dividers                                     |
| `muted`        | `#52645E` | Secondary text                               |
| `success`      | `#18764B` | Published, completed                         |
| `warning`      | `#925900` | Waiting for somebody                         |
| `danger`       | `#B42318` | Error, withdrawal                            |
| `info`         | `#285DC5` | Information, focus outline                   |

One token was added: `control`, `#7B8C86`, for the border of fields. WCAG asks for 3:1 contrast
there and `line` does not reach it.

## Type

| Family        | Use                                | Size                              |
| ------------- | ---------------------------------- | --------------------------------- |
| Manrope 600   | Headings                           | 28 to 36 px; sections 20 to 24 px |
| Inter         | Interface and portal text          | 14 to 16 px; portal 16 to 18 px   |
| IBM Plex Mono | SKU, passport and batch references | Same as the surrounding text      |

Fonts are served by the application, so a visitor makes no request to third parties.
Spacing uses 4, 8, 12, 16, 24, 32, 48 and 64 px. Controls have an 8 px radius and cards 12 to 16.

## Two elements of its own

- **Garment label.** The public passport looks like a sewn label, with a folded stitched edge.
- **Composition band.** Fibres are drawn as a woven strip in true proportion. Each one has a colour
  and a weave, and its name and percentage are always written beside it.

## Rules

- State is never shown by colour alone: badges have an icon and a word.
- Focus is always visible. Dialogs return focus to the control that opened them.
- Movement stops when the system asks for reduced motion.
- Each chart has a legend and the same data in a table.
- An error says what happened and what to do. An empty screen offers the next step.
- Buttons say what they do, and the confirmation repeats the same verb.

## Known compromise

`primary` is slightly less saturated than recommended for chart series. It is kept because the
specification fixes the palette; the QR and link series remain distinguishable with the common
forms of colour blindness.
