# Pocket Sports

Golf, tennis, pickleball, badminton, table tennis, sand volleyball, baseball, bowling, basketball, darts, boxing, archery, air hockey and frisbee on your big screen, with your phone as the controller. **Play: https://joshuamoy.com/pocketsports/** Made by [Joshua Moy](https://joshuamoy.com).

1. Open the link on a computer, tablet or TV browser.
2. Scan the QR code with an iPhone (Safari) or Android phone (Chrome) and allow motion access if asked.
3. Make your character. The first to join leads the group: they pick a sport and start it.
4. Hold the phone by its bottom edge. Golf: top pointing at the floor, hold still until it says READY, then swing. Rackets and bats: top pointing up. Bowling: hold the button, swing, let go.

Hold tight, use a case or strap, and check the space around you.

- **Party:** up to 8 players, one phone each, on one screen.
- **Online:** share the invite link or room code from either screen. It opens the controller on a phone and the game on a computer, tablet or TV browser.
- **Waiting for your turn?** Walk your character around the roped-off area, jump and bump into friends.

## How it works

A static site with no server of its own. The phone reads its gyroscope, works out swing speed and face angle, and sends
the finished swing to the big screen over WebRTC. The free PeerJS service only introduces the devices.
There is no relay, so some campus, work or mobile networks may block the connection: use the same home Wi-Fi, or a hotspot. Names and characters are stored only on your phone and sent to the room you join.

See [docs/DESIGN.md](docs/DESIGN.md) for golf and the shared modules, and [docs/SPORTS.md](docs/SPORTS.md) for the other sports.

## Development

    npm install
    npm test
    npm start      # http://localhost:8080

Before publishing, stamp a new version: `node tools/release.mjs 1.5`. Open pages then update themselves.

Phones only allow motion access over HTTPS, so test real swings on the published site.
`vendor/` holds copies of three.js, PeerJS and qrcode (all MIT licensed).
