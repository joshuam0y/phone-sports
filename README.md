# Phone Sports

Golf, tennis, pickleball, badminton, table tennis, baseball and bowling on your big screen, with your iPhone as the controller. **Play: https://joshuam0y.github.io/phone-sports/**

1. Open the link on a computer or TV browser.
2. Scan the QR code with your iPhone, open it in Safari and allow motion access.
3. Make your character. The first to join leads the group: they pick a sport and start it.
4. Hold the phone by its bottom edge. Golf: top pointing at the floor, hold still until it says READY, then swing. Rackets and bats: top pointing up. Bowling: hold the button, swing, let go.

Hold tight, use a case or strap, and check the space around you.

- **Party:** up to 4 players, one iPhone each, on one screen.
- **Online:** press **Copy link for a friend's screen**. Friends see the same game on their own screen and can join with their own phones.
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
