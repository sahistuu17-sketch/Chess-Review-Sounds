# Chrome Web Store listing (draft)

Copy these texts into the Chrome Web Store developer dashboard.

## Name
Chess Review Sounds

## Short description (from manifest.json, max 132 characters)
Hear and see your chess.com games: sounds and board effects for Brilliant, Tricky, Blunder, checkmate and more.

## Category
Fun (or Productivity)

## Detailed description
Your king gets mated. A revolver slides onto the board. Bang.

Chess Review Sounds adds sounds and short board effects to the games you go through on chess.com. Step onto a move and you hear what it was: Brilliant, Great, Tricky (!?), Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss or Blunder.

NO GAME REVIEW LEFT TODAY?
It still works. On the analysis board you hear checks, captures, castling, promotions and the end of the game.

WHAT YOU GET
• Four packs, switched with one click: Classic, Arcade, Medieval and Horror
• Checkmate scenes: the losing king is shot, lasered, split by an axe or dragged into the void
• Confetti for Brilliant, purple smoke for Tricky, a shaking board for Blunder
• A combo counter for three or more good moves in a row
• Make a clip: save a brilliant move, a blunder or a mate as a video with its sounds, tall, square or wide
• Or put the best moments of the game in one reel, ready for TikTok, Shorts or Reels
• Eleven looks for your clips, from a stone castle to neon and pixels, and classical music in the background
• Another pack for your opponent's moves, if you like
• Your own audio files for any move, with start and length

GOOD TO KNOW
• Free, with no account and no ads
• Runs only on analysis and review pages, never while you play
• Nothing is uploaded: your sounds and clips stay on your computer
• Every effect and every sound can be switched off
• Works in any language of the chess.com interface

If chess.com's own move sounds overlap with these, switch them off in chess.com's sound settings.

Open source: https://github.com/sahistuu17-sketch/Chess-Review-Sounds

Chess Review Sounds is an independent project and is not affiliated with or endorsed by Chess.com.

## Single purpose
Add sound to chess.com analysis and review pages: play a sound with an optional short visual effect for the selected move, and let the user save that same moment as a short video.

## Permission justifications
- **storage**: saves the user's chosen sounds and settings in the browser.
- **unlimitedStorage**: user-selected audio files can exceed the default 10 MB extension storage quota.
- **Host access (chess.com)**: the content script reads the classification and the notation of the selected move on analysis and review pages, and the moves of the game that lead to it for the optional clip. Nothing is sent anywhere.

## Data usage disclosures (dashboard form)
- Does not collect or use any user data.
- Does not use remote code.
- Privacy policy URL: https://github.com/sahistuu17-sketch/Chess-Review-Sounds/blob/main/PRIVACY.md

## Graphics (in the store folder next to the zip)
- `screenshot-1.png` to `screenshot-5.png`, 1280x800, in this order
- `promo-440x280.png`: small promo tile
- `marquee-1400x560.png`: marquee tile (optional)
- The store icon is `icons/icon128.png`, taken from the zip

## What's new in 0.13
Eleven looks for clips with their own boards and pieces, background music, a big 3-2-1 countdown, clips of any key moment from the last move, a mate in 2, 3 or 4 from your finished games, a description to paste under the post, and saving to a folder you choose.

## What's new in 0.12
Reels with the best moments of a game, square and wide clips, a rising combo sound, and quiet fast scrolling.

## What's new in 0.11
New look, four sound packs, board effects and checkmate scenes, the new Tricky (!?) move, clips, and sounds for games without a Game Review.
