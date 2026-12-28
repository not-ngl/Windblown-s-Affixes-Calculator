# Windblown's Affixes Calculator

Calculate affix combination probabilities for **Windblown** with multiple languages support, selectable game versions, gear/level/rarity/upgrade controls, and light/dark themes.

## Live Demo
[Just here](https://not-ngl.github.io/Windblown-s-Affixes-Calculator/).

## Features

- **Probability Calculator**: Choose a Weapon or Trinket, set its level, rarity, and upgrade tier, then select up to four affixes.
- **Version Fidelity**: Gear and affix pools adapt to the selected patch using `AddedIn`, `RemovedIn`, and `AddedBack`:
  - **Affix Count Sensitivity**: Accounts for available slots, including the two-affix cap in versions 0.1 and 0.2.
  - **Affix Nature Sensitivity**: Distinguishes common, uncommon, and rare affixes; rare affixes are introduced in version 0.7.
  - **Odds & Upgrade Sensitivity**: Models multiple upgrade tiers (0-3), their rare-affix odds, and version-specific roll chaining.
- **Multi-language Support**: Switch both game data and UI translations.
- **Light / Dark Theme**: Switch between themes matching the Windblown Wiki palette.

## Usage

1. Select a Weapon or Trinket and configure its level, rarity, and upgrade tier.
2. Select affixes in the available slots; the recap shows the current selection.
3. Read the calculated probabilities for your affix combination.

## Data & Sync

Game data and icons are synced from the [Windblown Wiki](https://windblown.wiki.gg/) by `scripts/fetch-wiki-data.js`. English is canonical; missing other language content falls back to English.

```bash
npm run fetch-data                   # Sync wiki modules and cache missing assets
npm run fetch-data -- --force-assets # Re-download all wiki assets
```

## Credits

- **Wiki data, icons & theme palette**: [Windblown Wiki](https://wiki.gg): source for game item/affix modules, icons, backgrounds, and light/dark theme stylesheets.
- **Header logos**: [Windblown Logo Generator](https://vercel.app) by emoman generated `wdb-logo-dark.png` and `wdb-logo-light.png`: [Light logo preset](https://windblown-logo-generator.vercel.app/?text=Affixes+Calculator&font=LT+Museum&style=normal&offset=1.5&gc=%2306d8f9&gs=10&c1=%2320dcdf&a1=1&c2=%23ffa8ff&a2=1&c3=%23ffffff&a3=1&c4=%23b3ddf3&a4=1) · [Dark logo preset](https://windblown-logo-generator.vercel.app/?text=Affixes+Calculator&font=LT+Museum&style=normal&offset=2&gc=%235100ff&gs=10&c1=%231ddcff&a1=1&c2=%23ff2dff&a2=1&c3=%23ffffff&a3=1&c4=%23b3ddf3&a4=1).

## Contributing

Feel free to submit issues or enhancement requests. If calculation results seem incorrect, check `src/js/probability.js` first: the formulas are documented there.
   
   To add a new language:
   1. Add translations to `UI_STRINGS` in `settings.js`
   2. Ensure corresponding wiki modules exist (e.g., `Module:Armes/Data` for French)
   3. Update `LANGUAGES` array in `scripts/fetch-wiki-data.js`
   4. Ensure good numbers formatting (e.g., `fr-FR` for French)

## License

Tool code: [MIT License](LICENSE)
Game assets & icons: © Motion Twin
Wiki data: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

---

*This is an unofficial fan tool. Not affiliated with Windblown developers or publishers.*
