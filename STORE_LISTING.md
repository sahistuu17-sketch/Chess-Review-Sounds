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
• Six packs, switched with one click: Classic, Arcade, Medieval, Horror, Orchestra and Real life
• Orchestra and Real life are made from real recordings: brass, harp and timpani, or a cash register, a rooster and a crying baby
• Checkmate scenes: the losing king is shot, lasered, split by an axe or dragged into the void
• Confetti for Brilliant, purple smoke for Tricky, a shaking board for Blunder
• A combo counter for three or more good moves in a row
• Make a clip: turn a Brilliant, a sacrifice or a mate into a video with a 3-2-1 countdown, ready for TikTok, Shorts or Reels
• Can you spot the mistake? A clip that shows a wrong move and then how it was punished
• The moment most worth watching is picked for you, the others are one click away
• A moving preview of every clip before you make it
• In a game that ended in mate it finds the mate in 2, 3 or 4 that could not be stopped
• Eleven boards for your videos, from newspaper print to a stone castle, with classical music
• A short description to paste under your post
• Notes after your game: where you rushed, where your time went, which moves to look at again and one thing to work on next
• Another pack for your opponent's moves, if you like
• Your own audio files for any move, with start and length

GOOD TO KNOW
• Free, with no account and no ads
• Runs only on analysis and review pages, never while you play
• Nothing is uploaded: your sounds and clips stay on your computer
• Every effect and every sound can be switched off
• Works in any language of the chess.com interface

Recordings used in the packs: VSCO 2 Community Edition (Versilian Studios, CC0), freesound.org contributors (CC0) by way of Sonic Pi and ESC-10 (Karol J. Piczak, CC BY 3.0). The full list is in the extension under More settings, Sound credits.

If chess.com's own move sounds overlap with these, switch them off in chess.com's sound settings.

Open source: https://github.com/sahistuu17-sketch/Chess-Review-Sounds

Chess Review Sounds is an independent project and is not affiliated with or endorsed by Chess.com.

## Single purpose
Bring the review of a finished chess.com game to life: play a sound and a short effect for the selected move, save that moment as a short video, and show short notes on how the player used their time.

## Permission justifications
- **storage**: saves the user's chosen sounds and settings in the browser.
- **unlimitedStorage**: user-selected audio files can exceed the default 10 MB extension storage quota.
- **Host access (chess.com)**: the content script reads the classification and the notation of the selected move on analysis and review pages, the moves of the game for the optional clip, and for the optional notes also the time shown next to each move, the clocks and the result. Everything is worked out in the page. Nothing is sent anywhere.

## Data usage disclosures (dashboard form)
- Does not collect or use any user data.
- Does not use remote code.
- Privacy policy URL: https://github.com/sahistuu17-sketch/Chess-Review-Sounds/blob/main/PRIVACY.md

## Graphics (in the store folder next to the zip)
- `screenshot-1.png` to `screenshot-5.png`, 1280x800, in this order
- `promo-440x280.png`: small promo tile
- `marquee-1400x560.png`: marquee tile (optional)
- The store icon is `icons/icon128.png`, taken from the zip

## What's new since 0.5
- New look: the popup is a chessboard, click a square to hear and change that move
- Six sound packs, two of them from real recordings, and sounds for Tricky (!?), checks, captures, castling and promotions
- Works on games without a Game Review
- Board effects and four checkmate scenes
- Clips: the best moments of a game, or a mistake and its punishment, as a video with a preview, eleven boards, music and a countdown
- Notes after a game: rushed moves, time trouble and one thing to work on
- Your own sounds and your silent slots stay as you set them
