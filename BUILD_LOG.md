# Switch Chess — Build Log

This file tracks meaningful changes to the game. Add new entries at the top of the **Entries** section.

## Project Summary

Switch Chess is a browser-based chess variant. When a piece captures another piece, the capturing piece keeps its color but transforms into the type of piece it captured.

## Current Rules

- White moves first, and turns alternate normally.
- Pieces use their standard chess movement patterns.
- A capturing piece becomes the captured piece type.
- The capturing piece keeps its original color.
- The original king is the royal piece and must be protected from check.
- The king is the only piece exempt from transformation and remains a king after capturing.
- Checkmate wins the game; stalemate ends in a draw.
- Pawns reaching the opposite end, by moving or capturing, promote to a chosen queen, rook, bishop, or knight.
- Castling is available when the royal piece is still a king, neither it nor the rook has moved, the path is clear, and no crossed square is under attack.
- En passant is available immediately after an opposing pawn advances two squares.

## Entries

### 2026-08-27 — Move history viewer

Added a non-destructive move-history timeline. The on-screen back and forward buttons or the keyboard Left and Right Arrow keys step through earlier positions without undoing moves. Board orientation is frozen while reviewing history, and returning to the latest position resumes normal play.

### 2026-08-27 — Promotion choice

Pawns reaching the back rank now open a promotion chooser with queen, rook, bishop, and knight options. The chooser appears whether the pawn advances into an empty square or captures on the back rank. Promotion overrides capture transformation for that move; computer players promote automatically.

### 2026-08-27 — Fixed board geometry and king exception

Locked the board to eight equal-width columns and eight equal-height rows so piece movement cannot visually resize the checker pattern. Fixed an overly broad dark-mode selector that incorrectly colored the bottom-right square yellow. The king now remains a king after every capture, and this exception is stated in the interface.

### 2026-08-27 — Special moves, color choice, and rated bots

Added kingside and queenside castling with movement and check restrictions, en passant with its one-turn eligibility window, White/Black/Random color selection against the computer, and four bot strengths labeled from 600 to 1800 Elo. The computer now opens automatically when the player chooses Black. The board layout was enlarged to use substantially more of the viewport.

The Elo values are gameplay difficulty labels, not official ratings from tournament play.

### 2026-08-27 — Checkmate, computer play, board rotation, and dark mode

Added check/checkmate and stalemate detection, legal-move filtering, a computer opponent, automatic board rotation for local two-player games, and a saved dark-mode preference.

Rule clarification: the original king is tracked as the royal piece and must be protected. Games end through checkmate rather than king capture.

### 2026-08-27 — Initial playable build

Added:

- Responsive single-page game interface.
- Complete 8×8 chess board and starting position.
- Click-to-select and click-to-move controls.
- Standard movement for pawns, knights, bishops, rooks, queens, and kings.
- Legal destination highlighting.
- Separate capture highlighting.
- The core capture-transformation mechanic.
- Pawn promotion to queen.
- King-capture victory screen.
- Undo-last-move control.
- New-game control.
- Last-move descriptions and board coordinate labels.
- Desktop and mobile layouts.

Design decisions:

- Used Unicode chess symbols so the game requires no image assets.
- Used an arcade-style king-capture rule to make transformations apply consistently to every piece.
- Kept the project dependency-free so it can run by opening `index.html` directly.

Verification:

- Confirmed all required project files were created.
- Reviewed movement, transformation, undo, promotion, and victory logic in source.
- Automated JavaScript syntax validation was not run because no JavaScript runtime is installed in the workspace environment.

Files created:

- `index.html`
- `styles.css`
- `game.js`
- `BUILD_LOG.md`

## Possible Next Steps

- Add sound effects and movement animation.
- Add local two-player names and a score counter.
- Add a captured-piece or transformation history panel.
