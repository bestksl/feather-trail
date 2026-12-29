# Wings of the Wild · 旷野之翼

[![3D Gaussian Splatting](docs/badges/3dgs.svg)](docs/technical.md#高斯林荫步道) [![WebGL 2](docs/badges/webgl2.svg)](web/gaussian.js) [![Three.js](docs/badges/threejs.svg)](web/world.js) [![Web Audio](docs/badges/web-audio.svg)](web/sound.js)

**Wings of the Wild is a first-person 3D wildlife photography game by [Light Witness Lab](https://github.com/light-witness-lab).** Follow birdsong up Mount Dashu, watch cormorants from a ferry on Lake Chaohu, or look for a red dragonfly in the reeds. Build two field guides with your own photographs of **420 bird species** and **48 insect species** across Hefei, China. The interface is in Chinese.

**[Play online in your browser](https://180.184.86.243:8443/)** · Solo, AI teams or multiplayer for up to six players.

> **Latest · 2026.12.25**　Mount Dashu 5.0 is now the default: 44 stops, 254 road segments and 29 water bodies aligned to the 0.75× target map, plus a new 365 m Noah's Ark viewing bridge. Laoshan Island's 1:1 shoreline and terrain fix shoreline shimmer and rectangular lake tiles, and the village reservoir returns to a shallow pond on its terrace. Add `?v=4` to revisit Mount Dashu 4.0.<br>
> [Mount Dashu 5.0 notes](docs/dashushan-5-preview.md)　·　[Mount Dashu · 4.0 archive map](docs/media/shushan-overview.jpg)　·　[West-expansion wetlands](docs/media/shushan-wetland.jpg)

## Latest in-game shots · 2026.12.24

| [![Mount Dashu north gate: new stone gateway and Banbian Street](docs/media/update-2026-12-24-01-gate.jpg)](docs/media/update-2026-12-24-01-gate.jpg) | [![Kaifu Temple lookout: five-courtyard temple below the TV tower](docs/media/update-2026-12-24-02-kaifu.jpg)](docs/media/update-2026-12-24-02-kaifu.jpg) | [![Latest 4.0 in-game map of Mount Dashu and West Park: 44 stops and the full trail network](docs/media/shushan-overview.jpg)](docs/media/shushan-overview.jpg) |
| --- | --- | --- |
| **Mount Dashu · North Gate**　new gateway, Banbian Street and a teammate heading in | **Kaifu Temple lookout**　five-courtyard temple below, TV tower above | **Mount Dashu & West Park**　4.0 archive map |
| [![East-slope stone steps: new steps, rails and signs](docs/media/update-2026-12-24-03-stairs.jpg)](docs/media/update-2026-12-24-03-stairs.jpg) | [![Giraffe enclosure](docs/media/update-2026-12-24-04-giraffe.jpg)](docs/media/update-2026-12-24-04-giraffe.jpg) | [![Squirrel monkey enclosure](docs/media/update-2026-12-24-05-monkey.jpg)](docs/media/update-2026-12-24-05-monkey.jpg) |
| **East-slope trail**　new stone steps, wooden rails and signs | **Giraffe enclosure**　Hefei Wildlife Park | **Squirrel monkey enclosure**　Hefei Wildlife Park |
| [![Sightseeing shuttle: three travel choices after picking a stop on the map](docs/media/update-2026-12-24-06-shuttle.jpg)](docs/media/update-2026-12-24-06-shuttle.jpg) | [![Field-guide and live-race rankings: top ten on the first screen (all names anonymised)](docs/media/update-2026-12-24-07-rank.png)](docs/media/update-2026-12-24-07-rank.png) | [![New loading screen: real reading progress and a bird fact](docs/media/update-2026-12-24-08-start.jpg)](docs/media/update-2026-12-24-08-start.jpg) |
| **Sightseeing shuttle**　about 3 seconds to a nearby roadside stop; 30-second cooldown | **Field-guide / live-race rankings**　top ten on the first screen; all names anonymised in this screenshot | **New loading screen**　real reading progress, release notes and a bird fact |
| [![New Mount Dashu map cover: TV tower, Kaifu Temple and the zoo](docs/media/update-2026-12-24-10-cover.jpg)](docs/media/update-2026-12-24-10-cover.jpg) | [![New Laoshan Island map cover: Zhongmiao pier and ferries](docs/media/update-2026-12-24-09-laoshan.jpg)](docs/media/update-2026-12-24-09-laoshan.jpg) | [![Aerial game map of West Park and Peach Blossom Island](docs/media/shushan-wetland.jpg)](docs/media/shushan-wetland.jpg) |
| **Mount Dashu · new map cover**　TV tower / Kaifu Temple / zoo triptych | **Laoshan Island · new map cover**　Zhongmiao pier and ferries | **West Park & Peach Blossom Island**　aerial game map |

*All shots above are in-game captures from the 2026.12.24 build; [read the December 24 update poster (Chinese)](docs/media/update-2026-12-24.jpg) · [more screenshots and camera originals](docs/screenshots/README.md).*

**Earlier features**　[30-second gameplay video (Dec 18)](https://raw.githubusercontent.com/light-witness-lab/feather-trail/main/docs/media/field-highlights.mp4)　·　[18 in-game views (Dec 20)](docs/media/field-notes-2026-12-20.jpg)　·　[December 18 update poster](docs/media/update-2026-12-18.jpg)　·　[Three full-size photos](docs/screenshots/README.md#三次快门)

Join AI photographers on Mount Dashu to photograph an azure-winged magpie. Track a black kite over Hengpaitou Dam, then take the ferry across Lake Chaohu to find a great cormorant on a wooden post.

**[Run the latest source](#run-locally)** to [take the ferry to Laoshan Island](docs/laoshan.md), [ride to the summit of Mount Dashu](docs/fieldcraft.md#骑上蜀山之巅), or switch between telephoto and [macro photography](docs/guide.md#微距拍虫) with one key.

**[Offline downloads · Feather Trail · v0.1.0-beta.1](https://github.com/light-witness-lab/feather-trail/releases/tag/v0.1.0-beta.1)** · [Windows x64](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_windows_x64.exe) · [Mac (Apple silicon)](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_macos_arm64.dmg) · [Mac (Intel)](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_macos_x64.dmg) · [Android test APK](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_android_universal.apk) · [Offline web ZIP](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/feather-trail_0.1.0-beta.1_web_offline.zip)

> The v0.1.0-beta.1 downloads use the original title, Feather Trail, and include five maps. The current build adds Laoshan Island, dual camera kits, insect flight photography and Mount Dashu 5.0 (`?v=4` revisits 4.0). The Chinese README is the most complete reference.

[Try the 3DGS trail](https://180.184.86.243:8443/?map=woods) · [Rendering notes](docs/technical.md#高斯林荫步道) · [48 screenshots](docs/screenshots/README.md) · [Controls](docs/guide.md) · [QR poster](docs/poster.jpg) · [简体中文](README.md)

## From birds to butterflies

| [![A swallowtail on a pink flower](docs/screenshots/macro-papilio.jpg)](docs/screenshots/macro-papilio.jpg) | [![A red dragonfly resting on a leaf](docs/screenshots/macro-dragon.jpg)](docs/screenshots/macro-dragon.jpg) |
| --- | --- |
| Cherry Blossom Trail · Swallowtail | Niujiao Daxu · Red dragonfly |

In **器材**, equip camera A with a telephoto lens and camera B with a macro prime. Keep the butterfly in view and select **装备 → 微距套装** or press **Z**. Walk closer, tap the butterfly to magnify it and tap its eye to focus. When it takes off, drag to keep it in frame. Once the focus box turns green, tap for one shot or hold for continuous shooting. Switch back to the telephoto kit to pick up where you left off, with the same focal length and viewing angle. [See both camera kits in the game](docs/screenshots/README.md#双机双镜与微距拍虫).

## 3D Gaussian Splatting through a telephoto lens

| Gaussian centers · debug view | In-game render · same viewpoint |
| --- | --- |
| [![Gaussian centers along a branch, colored by depth](docs/rendering/gaussian-centers.jpg)](docs/rendering/gaussian-centers.jpg) | [![A Common Kingfisher perched on the same branch in the rendered forest](docs/rendering/woodland-render.jpg)](docs/rendering/woodland-render.jpg) |

Follow the branch under the kingfisher’s feet. On the left, each dot marks the center of a 3D Gaussian. The branch reaches the edge of the frame. On the right, the tree trunk hides the end of the branch. The game draws the bird, trunk and distant forest separately.

**Rendering the trail** · We [sample scanned meshes](scripts/forest.cjs) to recreate stumps, fallen logs and mossy rocks with Gaussian splats. The browser loads **16,785 Gaussian splats** for the first view, then streams up to **320,174** at high quality. The [WebGL 2 renderer](web/gaussian.js) culls splats outside the view, projects the remaining Gaussians onto the screen as ellipses, then blends them from back to front. Press **G** or tap **3DGS** to switch quality levels.

In the image below, a Great Spotted Woodpecker sits to the right of the path. In the game, focus on a bird’s eye, then tap the aperture value or press **I**. As you stop down, more of the foliage behind the bird comes into focus.

| Woodland Trail · 3DGS | Woodpecker close-up |
| --- | --- |
| [![A kingfisher and woodpecker perched over the trail](docs/screenshots/woodland-trail.jpg)](docs/screenshots/woodland-trail.jpg) | [![The woodpecker’s eye in focus against soft foliage](docs/screenshots/great-spotted-woodpecker.jpg)](docs/screenshots/great-spotted-woodpecker.jpg) |

**Simulating the lens** · When you raise the camera, splats, meshes and bird plumage share a depth buffer. The [lens shader](web/world.js) uses each pixel’s depth, the focus distance, focal length and aperture to estimate blur. [See the rendering notes](docs/technical.md#高斯林荫步道) or [explore the roadmap](#technical-roadmap).

*Except for the Gaussian center visualization, all scenes here and in the [gallery](docs/screenshots/README.md) are in-game captures.*

## One bird, two lenses

The same Fairy Pitta sits on a fallen log 11.3 metres from the camera in both shots. These viewfinder captures show how changing from a zoom at 200 mm to a 600 mm prime changes the composition. The camera body, viewpoint, bird pose and shutter speed stay the same.

| Canon EOS R5 Mark II · RF 200–800 mm at 200 mm | Canon EOS R5 Mark II · RF 600 mm F4 prime |
| --- | --- |
| [![Fairy Pitta in its forest habitat](docs/screenshots/pitta-200mm.jpg)](docs/screenshots/pitta-200mm.jpg) | [![The same pitta at 600 mm](docs/screenshots/pitta-600mm.jpg)](docs/screenshots/pitta-600mm.jpg) |
| **1/1250 s · f/6.3 · ISO 800**<br>The wider view shows the bird in its habitat. | **1/1250 s · f/4 · ISO 320**<br>The eye stripe and blue wing patch stand out against soft foliage. |

The telephoto system simulates **17 cameras, 72 interchangeable lenses and 254 combinations**. Fourteen interchangeable-lens bodies account for 251 pairings. Three bridge cameras have built-in zooms. Open **器材** or press **K**, choose a body, search by focal length or model, then confirm with **装备两套器材**. With a prime, move closer or farther away to reframe.

| [![Camera selection and model preview](docs/screenshots/kit-tele.jpg)](docs/screenshots/kit-tele.jpg) | [![Red dot sight with a wider field of view](docs/screenshots/finder-red-dot.jpg)](docs/screenshots/finder-red-dot.jpg) |
| --- | --- |
| **Camera kit** · Rotate the model to inspect a pairing. [See all camera systems](docs/guide.md#选择器材). | **Viewfinder** · Choose a focus point in the EVF or use the red dot sight to track birds outside the frame. |

## From call to capture

| [![Eye focus on the pitta](docs/screenshots/finder-evf.jpg)](docs/screenshots/finder-evf.jpg) | [![A kingfisher in flight against a motion-blurred background](docs/screenshots/kingfisher-flight.jpg)](docs/screenshots/kingfisher-flight.jpg) |
| --- | --- |
| **Perched** · Focus on the eye and stop down to bring more branches into focus. | **In flight** · Pan with the bird to keep the eye steady in the frame. |

- **Listen.** The field guide includes recordings of 358 species. Select a bird that's present and tap **听声** or press **H**. [Web Audio](web/sound.js) pans the call based on its bearing relative to your camera, while a quiet arrow around the reticle points to the bird and shows its distance for 20 seconds. Tap **停止** to dismiss it.
- **Depth of field.** Tap the aperture value or press **I**. The [lens shader](web/world.js) estimates blur from focal length, aperture, focus distance and per-pixel depth.
- **Panning.** Birds [beat their wings, bank and spread their tails](web/flight.js) as they turn and land. When the bird takes off, swipe or rotate a phone with gyroscope support to keep its eye in focus. Hold the shutter for continuous shooting. At a simulated **1/80 s**, [panning speed](web/pursuit.js) controls the background streaks. The tracking score reflects how much the eye drifts across the frame.

On phones the game opens in landscape and requests fullscreen on the first tap on the loading screen or map picker when supported. Walk with your left thumb and look around with your right. On a computer, click the scene or press **V** to look around and **Esc** to release the cursor. Use WASD to move, press Q to raise or lower the camera and hold the left mouse button or Space for a burst. **B** opens the guide and **P** opens the album.

**Flight viewer** · [See a sample](docs/rendering/flight-preview.png) or run `npm run build:flight` and open `dist/flight-preview.html` in a browser. Pick any of the 420 species, rotate the view and slow playback to a quarter speed. Each mesh uses the perched bird’s own image. Underwing markings and rear views are approximations.

## Two ways to team up on Mount Dashu

Go solo, bring AI photographers or meet friends to see which team can photograph the most species before time runs out.

### Live multiplayer

[![A full eight-player room on Mount Dashu, seen from the blue team](docs/screenshots/live-eight.png)](docs/screenshots/live-eight.png)

*An earlier version of Mount Dashu in summer. Each team now has up to three players.*

Choose **进入游戏 → 组队游戏 → 真人房**, pick a unique nickname and join the blue or red team. The shared room is set on a summer day, with three seats per side. Open the map to locate other players or select a name on the roster to turn towards them.

| [![Four players on each team](docs/screenshots/live-roster.png)](docs/screenshots/live-roster.png) | [![Live players on the mountain map](docs/screenshots/live-map.png)](docs/screenshots/live-map.png) |
| --- | --- |
| **Roster** · See who's nearby and who's raising a camera. | **Map** · Split up to cover more ground, then meet by the lake. |

With at least one player on each side, the host can start a **1, 3 or 10 minute race**. Teammates photographing the same pitta earn one species for their team. The opposing team can still record it. The team with more distinct species at the finish wins. Equal counts mean a draw. Use binoculars to send a sighting to your team. In ten-minute races, choose your kit before the start and watch your stamina and battery.

[![A full live room on the lakeside boardwalk at sunset](docs/screenshots/live-lake.png)](docs/screenshots/live-lake.png)

*The [Go room server](room/) synchronizes positions, orientation, camera gestures and scores over WebSockets. Players share the movements of resident birds. Each browser schedules its own visiting birds.*

### AI photographers

Select **进入游戏**. Solo play starts with one AI companion. You can also explore alone or bring two companions. Team play starts a three-minute 2v2 race, with 3v3 available as an option. Your blue teammates follow you on the trail. During a race, Songfeng watches your chosen subject while other players look for species their team still needs.

| [![Choosing individual AI players](docs/screenshots/ai-squad.jpg)](docs/screenshots/ai-squad.jpg) | [![Three companions on the forest path](docs/screenshots/ai-teammates.jpg)](docs/screenshots/ai-teammates.jpg) |
| --- | --- |
| **Pick your teams** · Select each photographer or use a preset. | **Regroup** · Call your companions back into view. |
| [![Species and first sightings by team](docs/screenshots/bird-race-result.jpg)](docs/screenshots/bird-race-result.jpg) | [![A group portrait with seven AI photographers](docs/screenshots/ai-portrait.jpg)](docs/screenshots/ai-portrait.jpg) |
| **Results** · See who recorded each species first. | **Group portraits** · Choose a parka, a down jacket or a white-eye mascot suit for a summit portrait. |

The [AI behaviour](web/aiflock.js) runs locally, even offline. A bot has to stop, raise its camera and hold its aim for at least **1.15 seconds**. The game checks for obstructions before [awarding credit](web/birdrace.js). Its records last only for the race. Your field guide and album contain your own work.

## Seven maps, eight scenes

| [![Hefei skyline from the east side of the TV tower gallery](docs/media/shushan-gallery-east.jpg)](docs/media/shushan-gallery-east.jpg) | [![Kaifu Temple after snowfall, seen from the south side of the gallery](docs/media/shushan-gallery-south.jpg)](docs/media/shushan-gallery-south.jpg) |
| --- | --- |
| **Looking east** · Hefei beyond the railing | **Looking south** · Kaifu Temple in the snow |

Climb the spiral stairs on the summit TV tower to reach both viewpoints. The [Mount Dashu overview](docs/media/shushan-overview.jpg) is the archived 4.0 in-game map with all 44 stops. Mount Dashu 5.0 is the default from 2026.12.25; see the [5.0 notes](docs/dashushan-5-preview.md). The [West Park aerial](docs/media/shushan-wetland.jpg) and poster frames marked **航拍** use a developer camera with a longer draw distance and lighter fog.

Explore Mount Dashu [by day](https://180.184.86.243:8443/?map=shushan) or [at night](https://180.184.86.243:8443/?map=night), [Laoshan Island](docs/laoshan.md) with 124 species and a 1:1 shoreline and terrain rebuilt from OpenStreetMap and Terrarium data, [Hengpaitou](https://180.184.86.243:8443/?map=hengpaitou) with black kites and ospreys above the dam, the [Niujiao Dawei wetlands](https://180.184.86.243:8443/?map=niujiao), [Autumn Lake](https://180.184.86.243:8443/?map=autumn), the [Woodland Trail](https://180.184.86.243:8443/?map=woods) and the [Cherry Blossom Trail](https://180.184.86.243:8443/?map=orchard). The guide covers 30 resident species and 330 rotating visitors. Habitats and seasons are designed for play.

| [![Hengpaitou · new map cover: overflow dam, gate and a red kite](docs/media/update-2026-12-24-11-hengpaitou.jpg)](docs/media/update-2026-12-24-11-hengpaitou.jpg) | [![Niujiao Dawei · new map cover: windmill and flower fields](docs/media/update-2026-12-24-12-niujiao.jpg)](docs/media/update-2026-12-24-12-niujiao.jpg) |
| --- | --- |
| Hengpaitou · new map cover (overflow dam and red kite) | Niujiao Dawei · new map cover (windmill and flowers) |
| [![Autumn Lake · new map cover: bench and golden ginkgo](docs/media/update-2026-12-24-13-autumn.jpg)](docs/media/update-2026-12-24-13-autumn.jpg) | [![Laoshan Island · new map cover: Zhongmiao pier and ferries](docs/media/update-2026-12-24-09-laoshan.jpg)](docs/media/update-2026-12-24-09-laoshan.jpg) |
| Autumn Lake · new map cover (autumn bench) | Laoshan Island · new map cover (Zhongmiao pier and ferries) |

From the summit, look east for soaring raptors or follow the western ridge trail to find visitors in the canopy. [More screenshots and camera originals](docs/screenshots/README.md).

| [![Mount Dashu and West Park · 4.0 archive in-game map](docs/media/shushan-overview.jpg)](docs/media/shushan-overview.jpg) | [![West Park and Peach Blossom Island · aerial](docs/media/shushan-wetland.jpg)](docs/media/shushan-wetland.jpg) |
| --- | --- |
| Mount Dashu and West Park · 4.0 archive in-game map | West Park and Peach Blossom Island · aerial |

## Accounts and backups

Play as a guest or select **登录 → 注册账号** on a server with accounts enabled. Tap the dice to generate a login name, nickname or password. Save your recovery code separately. The optional account card shows your password in plain text. Keep it out of shared albums. Your profile lets you change your nickname, merge this browser’s guest records and choose whether to share race results. Synced species counts automatically appear on the guide board, anonymously unless you choose a masked nickname. The leaderboard never shows account numbers, login names or photos.

The initial WeChat release saves the latest 36 photos locally. Clearing WeChat game data or changing devices cannot automatically restore the local archive. WeChat and Web have separate local archives. **Original photos stay on the device that took them.** Before switching devices, replacing the offline file or clearing site data, export a full bird backup from **我的图鉴 → 备份与恢复**. Back up the insect album separately under **微距相册 → 备份**. Bird backups from Feather Trail still work.

## Technical roadmap

These are experiments under consideration. The current game runs in a browser with a Go multiplayer service.

| Direction | First experiment |
| --- | --- |
| Mobile rendering | Repeat a walk, a camera lift and a burst on the same trail. Measure sorting time, graphics memory use and time to the first shot. |
| Rust and WebAssembly | If splat culling and sorting dominate CPU time, benchmark a small Rust/Wasm implementation against JavaScript, including the cost of transferring data. |
| WeChat Mini Games | Prototype movement, photography and local saves on one map before assessing the remaining maps and multiplayer. |
| Shared birds | Check resident flight paths over poor connections and after reconnecting, then evaluate shared visitor sightings. |

## Playing offline

The **v0.1.0-beta.1** downloads were released as Feather Trail with five maps, field recordings and AI races. Build from the current source for Laoshan Island, summit rides, macro photography and in-flight bursts. Offline builds save locally. Accounts and live multiplayer require a server.

- **Windows and macOS** · Walk with WASD. Press Q to raise or lower the camera, or hold F or the right mouse button for a quick look. Track with the mouse, trackpad or arrow keys. Hold Shift for fine adjustments. Zoom with the wheel or a two-finger vertical swipe, and pan with a horizontal swipe. Tap the left mouse button or Space for one shot, or hold for a burst.
- **Android** · Hold the phone horizontally. Walk with the left thumbstick, swipe to look around and tap the camera button to aim and shoot. This APK uses a temporary test signature.
- **Offline web ZIP** · Extract the archive and open `index.html` in a browser that supports WebGL. No server is required.

[Beta notes and signing details](https://github.com/light-witness-lab/feather-trail/releases/tag/v0.1.0-beta.1) · [SHA-256](https://github.com/light-witness-lab/feather-trail/releases/download/v0.1.0-beta.1/SHA256SUMS.txt) · [Installation and backups (Chinese)](packaging/README.md) · [Build workflow](https://github.com/light-witness-lab/feather-trail/actions/workflows/release.yml)

## Run locally

The browser client uses Three.js and WebGL for rendering. A Go server synchronizes player movements and race scores over WebSockets.

Use Node.js 22.13 or later. The game assets are included. For solo play and AI teams, run the following commands and open [the local preview](http://127.0.0.1:8765/).

```sh
git clone https://github.com/light-witness-lab/feather-trail.git
cd feather-trail
npm start
```

To play with local clients, install Go 1.22 or later and run `npm run room` from the repository root. Open [the local multiplayer site](http://127.0.0.1:18769/) in two browser windows and join with different nicknames. For hosting, see the [server notes](preview/README.md) and [reverse proxy example](deploy/live.locations.conf.example). Set `FEATHER_TRAIL_HOSTS` to the public HTTPS host, including a non-default port if applicable.

To enable accounts, use a C compiler with CGO enabled and run `npm run room:accounts`. Open [the local account server](http://127.0.0.1:60778/). It keeps SQLite data in `work/players.sqlite3`.

Run `npm run offline` to build a standalone `旷野之翼.html` for solo and AI play. With Python 3 installed, run `npm run package:web` to create a ZIP with the game and license notices in `dist/`. To rebuild the asset manifest and run the automated checks, use the following commands.

```sh
npm ci
npx playwright install chromium
npm run build
npm test
npm run test:flight
npm run test:browser
npm run test:touch
npm run test:macro
npm run test:room  # requires Go
```

The [web client](web/), [Go server](room/), [art and metadata](art/), [build tools](scripts/) and [tests](tests/) are included. Some asset processing scripts need additional source inputs. See the [technical notes](docs/technical.md) for details.

## License

Original code is available under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE): MIT-style terms for everyone except Anthropic, PBC, its affiliates and agents, and the Claude family of crawlers, models and services. It is a source-available license, not OSI-approved open source. Libraries and media, including artwork, screenshots, the poster and recordings, have separate terms. **99 audio clips have noncommercial restrictions.** Check the [source notes](SOURCES.md) and the [per-recording credits and licenses](art/recordings.json) before redistributing the assets.
