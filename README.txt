Pokérole – Move Animations
by Shiraori Askiras · Foundry VTT V13–V14 · Pokérole system 0.6.8+ · English / German

Automatic canvas animations and sounds for moves and status ailments.
No asset packs needed – everything is drawn in code.

Support my work: https://ko-fi.com/shiraori_askiras

INSTALL
Paste this manifest URL into Foundry (Add-on Modules → Install Module):
https://github.com/ShiraoriAskiras/pokerole-animations/releases/latest/download/module.json

MOVES
- Every move is animated by type, category (physical lunge, special
  projectile, support aura) and target (single, all foes, area, battlefield).
- A missed accuracy roll plays the miss; a hit waits for the damage roll and
  grows with the damage. Critical hits and knock-outs get extra effects.
- Healing and leech moves show green energy; move traits (bite, punch, sound,
  shield …) add their own effects.
- Target the defending tokens before rolling.

STATUS AILMENTS
Burn, poison, paralysis, frozen, sleep, confusion, infatuation, flinch and
fainting get their own animation and a subtle lasting effect on the token.

SOUNDS & SETTINGS
- Built-in sounds per type; the GM can replace them with own audio files.
- Each player sets volume, particle amount and speed, or turns it off.
- Preview window in the settings.

MACROS
game.modules.get("pokerole-animations").api  (play, playForAll, registerTheme)
