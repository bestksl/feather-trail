# Feather Trail · 寻羽

**Feather Trail is a first-person 3D bird photography game set in Hefei, China.** Open it in a browser on your phone or computer, put on headphones and follow the calls. Fill a field guide of 360 species with your own photographs.

On the [Woodland Trail](https://180.184.86.243:8443/?map=woods), zoom to 800 mm and the tree trunk blocking your view of a kingfisher gets bigger too. Step sideways until the eye comes into view and the focus box turns green. The trail uses **3D Gaussian Splatting (3DGS)** to render stumps, fallen logs and mossy rocks. Even the splats on a log contribute to depth of field through the lens.

Spend a quiet afternoon waiting for a kingfisher to skim the lake, or head to Mount Dashu with friends or AI companions and see which team can photograph the most species before time runs out.

**[Play in your browser](https://180.184.86.243:8443/)** · [22 in-game screenshots](docs/screenshots/README.md) · [QR poster](docs/poster.jpg) · [简体中文](README.md)

[![First-person view of the trail on a touch screen](docs/screenshots/field-mobile.jpg)](docs/screenshots/README.md)

> The game interface is in Chinese. All scenery, birds and gameplay images in this guide and the gallery were captured in the game.

## Explore five maps

Find **360 species** across the daytime and night trails of Mount Dashu, the Niujiao Dawei wetlands, a lakeside in autumn, a woodland path and a cherry blossom trail. There are 30 resident species and 330 rotating visitors. Listen to field recordings for 358 species. The seasons, habitats and encounter rates are designed for play.

| In the field | Through the lens |
| --- | --- |
| [![A woodland path rendered with Gaussian splats](docs/screenshots/woodland-trail.jpg)](docs/screenshots/woodland-trail.jpg)<br>Woodland Trail · 3DGS | [![A Great Spotted Woodpecker on a branch](docs/screenshots/great-spotted-woodpecker.jpg)](docs/screenshots/great-spotted-woodpecker.jpg)<br>Great Spotted Woodpecker |
| [![A bench by the lake](docs/screenshots/autumn-lake.jpg)](docs/screenshots/autumn-lake.jpg)<br>Autumn at the lake | [![A kingfisher in autumn light](docs/screenshots/kingfisher.jpg)](docs/screenshots/kingfisher.jpg)<br>Common Kingfisher |

The [WebGL 2 renderer](web/gaussian.js) draws the first view of the Woodland Trail with 16,785 splats. Two more batches bring the total to 320,174 at high quality. Press **G** or tap **3DGS** to switch quality levels and compare the detail on a fallen log.

## Take a photograph

On a spring or summer day, follow the calls along the trail on Mount Dashu. Look for a flash of blue on a fallen log, raise your camera and focus on the eye of a Fairy Pitta. Wait until the frame turns green, then take the shot.

- Pick from 13 simulated cameras and 72 interchangeable lenses, with **186 valid combinations**. Try a short focal length first, then zoom in for a close-up.
- Select a bird in the field guide and tap **听声** when it appears. Web Audio pans the call left or right based on the bird’s bearing relative to the camera. Turn and listen again.
- Use the electronic viewfinder for precise framing or the red dot sight to follow movement. Focus on the eye, then press **I** or tap the aperture value to stop down and watch the branches behind the bird sharpen. The [lens shader](web/world.js) uses focal length, aperture and per-pixel depth to estimate blur.
- Switch on **飞版** and hold the shutter during the focus countdown. Pan as the bird takes off to shoot up to three frames at a simulated 1/80 s. Your panning speed determines the [background streaks](web/pursuit.js). Your tracking score depends on how far the eye drifts in the frame.

[![A flying kingfisher with a motion-blurred background](docs/screenshots/kingfisher-flight.jpg)](docs/screenshots/kingfisher-flight.jpg)

On a phone, hold the screen horizontally, move with your left thumb and look around with your right. On a computer, use WASD to move, right-click to raise the camera and left-click to shoot. **B** opens the field guide and **P** opens the album.

## Go birding together

On Mount Dashu, choose **AI 组队** to bring up to three companions or set up a 1v1 to 4v4 match. For a live game, choose **真人组队**, pick a nickname and join the red or blue team. The shared summer daytime room has four seats per side. With a player on each team, the host can start a 1, 3 or 10 minute race. Each species counts once per team.

| AI group photo | Live room, host view |
| --- | --- |
| [![Eight photographers on the trail](docs/screenshots/ai-group-photo.jpg)](docs/screenshots/ai-group-photo.jpg) | [![Two local clients in the live room](docs/screenshots/live-room.jpg)](docs/screenshots/live-room.jpg) |

Photos and discoveries stay in the browser. Export a backup from the field guide before changing devices or clearing site data. The live server shares nicknames, team assignments, in-game poses, equipment appearance and race records. It uses client-reported species and keeps a single room in memory.

## Run locally

The browser client uses Three.js and WebGL for rendering. A Go server synchronizes player movements and race scores over WebSockets.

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
