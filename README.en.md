# Feather Trail · 寻羽

[简体中文](README.md) · [Play in your browser](https://180.184.86.243:8443/) · [22 in-game screenshots](docs/screenshots/README.md) · [QR poster](docs/poster.jpg)

Follow the sound of a bird through the forest on Mount Dashu. Look for a flash of blue on a fallen log, raise your camera and focus on the eye of a Fairy Pitta. Wait until the frame turns green, then take the shot.

[![First-person view of the trail on a touch screen](docs/screenshots/field-mobile.jpg)](docs/screenshots/README.md)

**Feather Trail** is a 3D bird photography game set in Hefei, China. It runs in a browser with Three.js and WebGL. The game interface is in Chinese. All scenery, birds and gameplay images in this guide and the gallery were captured in the game.

## Explore five maps

Find **360 species** across the daytime and night trails of Mount Dashu, the Niujiao Dawei wetlands, a lakeside in autumn, a woodland path and a cherry blossom trail. There are 30 resident species and 330 rotating visitors. Listen to field recordings for 358 species. The seasons, habitats and encounter rates are designed for play.

| Autumn at the lake | Common Kingfisher |
| --- | --- |
| [![A bench by the lake](docs/screenshots/autumn-lake.jpg)](docs/screenshots/autumn-lake.jpg) | [![A kingfisher in autumn light](docs/screenshots/kingfisher.jpg)](docs/screenshots/kingfisher.jpg) |

## Take a photograph

- Pick from 13 simulated cameras and 72 interchangeable lenses, with **186 valid combinations**. Try a short focal length first, then zoom in for a close-up.
- Open the field guide, select a bird, then use **听声** to hear where it is when nearby. Use the electronic viewfinder for precise framing or the red dot sight to follow movement.
- Switch on **飞版** and hold the shutter during the focus countdown. Pan as the bird takes off to shoot a burst of up to three frames with a simulated 1/80 s exposure.

[![A flying kingfisher with a motion-blurred background](docs/screenshots/kingfisher-flight.jpg)](docs/screenshots/kingfisher-flight.jpg)

On a phone, hold the screen horizontally, move with your left thumb and look around with your right. On a computer, use WASD to move, right-click to raise the camera and left-click to shoot. **B** opens the field guide and **P** opens the album.

## Go birding together

On Mount Dashu, choose **AI 组队** to bring up to three companions or set up a 1v1 to 4v4 match. For a live game, choose **真人组队**, pick a nickname and join the red or blue team. The shared summer daytime room has four seats per side. With a player on each team, the host can start a 1, 3 or 10 minute race. Each species counts once per team.

| AI group photo | Live room, host view |
| --- | --- |
| [![Eight photographers on the trail](docs/screenshots/ai-group-photo.jpg)](docs/screenshots/ai-group-photo.jpg) | [![Two local clients in the live room](docs/screenshots/live-room.jpg)](docs/screenshots/live-room.jpg) |

Photos and discoveries stay in the browser. Export a backup from the field guide before changing devices or clearing site data. The live server shares nicknames, team assignments, in-game poses, equipment appearance and race records. It uses client-reported species and keeps a single room in memory.

## Run locally

Use Node.js 22.13 or later. The game assets are included. For solo play and AI teams, run the following commands and open [the local preview](http://127.0.0.1:8765/).

```sh
git clone https://github.com/light-witness-lab/feather-trail.git
cd feather-trail
npm start
```

To play with local clients, install Go 1.22 or later and run `npm run room` from the repository root. Open [the local multiplayer site](http://127.0.0.1:18769/) in two browser windows and join with different nicknames. For hosting, see the [server notes](preview/README.md) and [reverse proxy example](deploy/live.locations.conf.example). Set `FEATHER_TRAIL_HOSTS` to the public HTTPS host, including a non-default port if applicable.

Run `npm run offline` to build `寻羽.html` for offline solo and AI play. To rebuild the asset manifest and run the automated checks, use the following commands.

```sh
npm ci
npx playwright install chromium
npm run build
npm test
npm run test:browser
npm run test:room  # requires Go
```

The [web client](web/), [Go server](room/), [art and metadata](art/), [build tools](scripts/) and [tests](tests/) are included. Some asset processing scripts need additional source inputs. See the [technical notes](docs/technical.md) for details.

## License

Original code is available under the [MIT License](LICENSE). Libraries and media, including artwork, screenshots, the poster and recordings, have separate terms. **99 audio clips have noncommercial restrictions.** Check the [source notes](SOURCES.md) and the [per-recording credits and licenses](art/recordings.json) before redistributing the assets.
