# Phone Golf

Golf on your big screen, with your phone as the club. **Play: https://joshuam0y.github.io/phone-sports/**

1. Open the link on a computer or TV browser.
2. Scan the QR code with an iPhone (Safari) or Android phone (Chrome) and allow motion access if asked.
3. Make your character, then tap **Start game**.
4. Hold the phone at its bottom edge with the top pointing at the floor. Hold still until it says READY, then swing.

Hold tight, use a case or strap, and check the space around you.

- **Party:** up to 4 players, one phone each, on one screen.
- **Online:** share the invite link or room code from either screen. It opens the controller on a phone and the game on a computer, tablet or TV browser.
- **Waiting for your turn?** Walk your character around the roped-off area, jump and bump into friends.

## How it works

A static site with no server of its own. The phone reads its gyroscope, works out swing speed and face angle, and sends
the finished swing to the big screen over WebRTC. The free PeerJS service only introduces the devices.
There is no relay, so some campus, work or mobile networks may block the connection: use the same home Wi-Fi, or a hotspot. Names and characters are stored only on your phone and sent to the room you join.

See [docs/DESIGN.md](docs/DESIGN.md) for the module layout.

## Development

    npm install
    npm test
    npm start      # http://localhost:8080

Before publishing, stamp a new version: `node tools/release.mjs 1.5`. Open pages then update themselves.

Phones only allow motion access over HTTPS, so test real swings on the published site.
`vendor/` holds copies of three.js, PeerJS and qrcode (all MIT licensed).
