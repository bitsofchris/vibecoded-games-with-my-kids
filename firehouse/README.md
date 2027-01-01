# Firehouse

A 3D firefighting game. Read about the call, choose who to send, then **hold a finger on the fire to spray it yourself**. You are also the commander: tap a unit, tap a fire or a place, and it goes. Earn money for your own hose and your station, clear 25 calls in 5 chapters, answer extra calls in between, climb 20 ranks, and see how long you last on the night shift.

Read this before changing the game. The repo's `AGENTS.md` still comes first.

## Files

No build step. `index.html` loads plain scripts in this order, and they share top-level names (no modules):

| File | What it holds |
| --- | --- |
| `three.min.js` | three.js r160, the last line of versions with a plain-script build |
| `js/models.js` | The models, packed. Made by `dev/models/build.py`, never edit it by hand |
| `js/toys.js` | Unpacks the models and moves them: wheels, springs, poses for people, doors and windows on houses, and the last step of the picture (glow, soft shadows, colours) |
| `js/places.js` | What each place looks like: harbor, city, forest, town, countryside. Only for the eye |
| `engine.js` | Generated. Fire, water, breaking buildings and Box3D physics, as WebAssembly in base64. Never edit by hand |
| `js/levels.js` | **Most tuning lives here.** Building types, units and prices, gear, chapters, the 25 calls, the night shift, old-save upgrades, and `buildCall`, which lays out a map |
| `js/route.js` | Path finding round houses, trees and flames |
| `js/round.js` | One call: the rules, orders, what each unit does by itself, the forecast, scoring and pay |
| `js/core.js` | Element lookup, the save game, views into engine memory |
| `js/sound.js` | All sound, made in code |
| `js/scene.js` | three.js scene, ground painting, plants and wind, flames, smoke, models |
| `js/game.js` | Input, drawing plans, the bottom panel, the station, the map of calls, the main loop |
| `flame.jpg`, `smoke.png` | Made by the programs in `dev/art` |
| `fonts/` | Bungee and Nunito, under the Open Font License (kept next to them). The game loads nothing from other sites |
| `../ios/` | The iPhone and iPad app: the same files, copied in at every build. See its README |
| `dev/models/` | **All 3D models, made in Blender by script.** `kit.py` is the toolbox, `vehicles.py`, `people.py`, `places.py` and `boats.py` are the models, `build.py` packs them into `js/models.js`, `pictures.py` renders the menu pictures into `pics/` |
| `dev/` | Engine source, test bots, touch test. The game never loads it |

`levels.js`, `route.js` and `round.js` must not touch the page: the bots run them in node.

## How it works

- **World:** 60 × 96 metres, x to the right, z down the screen. The whole call fits one fixed view.
- **Fire:** a 90 × 144 grid with a real heat balance. Ground types: 0 bare, 1 lawn, 2 tall dry grass, 3 brush, 4 woods litter, 5 pasture, 6 water, 7 stubble.
- **Forecast:** `buildCall` makes two or three possible fire fronts (`L.opts`) with odds. One is rolled on every visit (`L.pick`). Before the fire starts, only show the player `L.opts`, never the pick. Nobody can dig in `L.no`.
- **Orders:** `round.send` (go there), `round.attack` (spray that until it is out), `round.protect` (dig round a home). An order interrupts everything. `u.cmd` holds it. When it is done, `choose` picks the next target.
- **Your hose:** holding the screen (`round.hold`) hands the chosen unit's hose to the player. If that unit cannot reach, `bestHose` in `game.js` picks one that can. The strength is the unit's `flow` × `round.me.mul` × `round.hk`; `HERO` in `levels.js` holds the four upgrades (power, wide, reach, blast). `hk` fades faster than `wk` as calls get harder, so hose upgrades matter. `round.blast` is the big splash.
- **Wet ground:** the engine keeps the water in every patch of ground (`fireTex`, blue channel) and in every house wall. `wetten` in `scene.js` colours it: damp is darker, soaked is blue with glints and flattened grass. It is the real state, so blue grass really is harder to light, and it dries by itself. Water the ground cannot take soaks into the patches beside it. It must not run off as a thin sheet: that flickered in places nobody had sprayed.
- **Seeing past the finger:** `S.aim`, chosen on the settings page (`settings` in `game.js`). `'above'` (the default, Chris prefers it): the water lands above the finger (`held`). `'zoom'`: `bubble` in `scene.js` draws the scene again through a longer lens (`uLens` = 1: thin flames, no smoke, stronger wet and dry) in a circle beside the finger. `'plain'`: under the finger. A mouse always aims where it points.
- **The circle:** `sightTick` in `game.js` draws it exactly where the player points, always the same size, facing the player. It never snaps to anything (Chris found that confusing). If the water cannot get there it goes pale and a blue dot shows where the water lands (`streamHit` in `route.js` follows the stream to the first ground, wall or roof). Smoke is thinned (`uThin`) while the player sprays and while a building burns.
- **Fire inside a building:** the flames the player sees ARE the fire. There used to be a hidden heat that brought them back, and the first house call could not be won; do not bring that back. `round.jets` lists, for each building burning inside, its openings: up to four front windows and one or two places on the roof, each with flames of size `f` (0 to 1). Left alone they grow, and every 6 to 8 s the fire breaks out of one more (`at`; dark smoke for 3 s before, `warn`; glass bursts, `burst` event). Water makes them smaller; at 0 an opening is out, its wall is soaked, and it stays out for 35 s, then can break out again, later and smaller each time (one crew must always be able to finish). The small flames on the walls and the roof (`J.loose`, from `E.loose`) count too: they are in the orange bar, shrink under the circle (`E.douse`), and the building is saved (`E.outHouse`) only when not one flame is left. Nothing visible may ever vanish by itself. Flames that were beaten part of the way down come back only a little (`j.low`), so going from one to the next is never for nothing. How fast it burns down (`LOSE`) follows from how much still burns (`E.lead`).
- **Aiming at a building:** the circle on or near flames (`covering`, `coverOf`, measured on the screen) puts them out in about `KNOCK` seconds for a first crew. Water anywhere else on the building works on the nearest flames at half speed, so holding in the middle of the house also wins, slower. Water from everybody else counts by weight (`SOAK`): enough to help, not enough to win alone. A crew that cannot get at the flames walks round (`round_`). Crews are best at windows, trucks at the roof (`suit`).
- **Checking house fires:** `dev/house-play.py` plays them through the real page with a shaky, late finger and seven habits (reads the flames, presses the middle, sweeps, finger right on the flames, short bursts, starts at once, does nothing). All but the last must save the kitchen fire with a first crew and no upgrades, on a phone and on an iPad. Run it after any change to hoses, buildings or aiming. A building only starts to fall apart when the green bar is nearly empty (`led` in `fire.inc`). The circle just above a burning building counts as its roof (`past`), and flames never come out of a window hidden behind another building (`hidden`). Stars from the bots are not enough: two stars there can mean the house burnt down.
- **Hose strength on the ground:** `GRIP` (crew, truck) is how much of the player's water does its work, `CREW` how a crew compares with a truck of the same flow, and `BIG` how much tall flames hold it back (`E.hand`). A first crew soaks dry grass in about 9 s and an engine in about 5 s; Chris found 4.6 s and 1.9 s too strong. At a building the speed is `KNOCK` instead.
- **Fire lines:** crews dig only what can burn. On a road (`onRoad`) they walk across: no digging, and it does not count towards how much they can dig (`digLen`). Call 1 (`sure`) always starts upwind of the house, so the first lesson, a line across the grass (`firstLine`), always makes sense. A line holds the fire for about 20 s, then it jumps, so somebody has to spray.
- **Picture pages:** `INTRO` in `levels.js` holds pages shown once before a call that brings something new (`S.seen`), and again from "Show me how" on the call's page. The pictures in `intro/` are taken from the real game by `dev/intro-shots.py`; run it again when the look of the game changes. After that, `coach` in `game.js` points with the hand until the player has done it (`S.held`, `S.jets`). Raise `INTRO_V` when a page changes, so it shows once more. The `roof` page comes the first time a truck goes to a burning building.
- **Fire coming back:** never without a reason the player can see. Damp ground (`DAMP` in `fire.inc`) cannot be lit by anything but its own drying out next to flames. A put-out patch stays hot inside (`smol_`); water on top steams away first and costs it heat. Once dry, with unburnt dry fuel beside it, it warms up for 4.5 real seconds (`flr_`, `E.warms`), then lights. Grass cools at once; brush and woods come back after a quick splash, not after a second of soaking (`dev/bots/relight.js`). More fire at the edge (`round.brew`) gives 4 s of the same warning and skips ground that is damp or burnt. `round.warm` lists all of these; `sightTick` draws smoke, a growing glow and a filling red ring.
- **Rescue runs by itself:** one of every crew (`runTick`, `u.runner`) runs to whoever needs it most, waits with them (`folkTick`) and walks them back, while the crew keeps spraying. No order is needed, runners do not get hurt, and nothing may ever make the player wait for a rescue. Only lost people outdoors have to be found: a crew must come within 22 m, or a brush truck drives there. Because of this, "Get everybody out" is not the pass goal of a call with people inside, or doing nothing would pass it.
- **The shop:** three cards (`TRACKS` in `levels.js`): your hose, crews, trucks. Each is a list of things in a fixed order with one button for the next (`nextStep`, `takeStep`). What a later chapter opens is passed over until then. There is no choosing of bays and no selling; the choice is which card to spend on. All three must fit a phone without scrolling, with one short line each.
- **Ranks:** every call gives points, won or lost (`callXp`, `S.xp`). `RANKS` has 20, each bringing something new to the station (built in `scene.js` under the same key, shown by `showBase`). `rankXp` sets how long the ladder is: about 160 calls.
- **Places:** every call is in one of five (`PLACES`, `placeOf`): countryside, deep forest, city, town, harbor. `buildCall` lays out what matters (streets with a crossing or a park, the town's rows of houses under burning woods with `grid`, thick woods with `thick`, the pier with `kind: 'harbour'`). `js/places.js` adds everything that is only for the eye: skyline, pines, fields, sea, hulls. Nothing in there may change how a call plays.
- **Harbor:** a pier runs up the middle like a city street. Boats are ordinary buildings (`t` in `KIND`) on a hull (`b.boat`, `b.hull`). `L.water(x, z)` says what is water: crews and trucks never go in, the fireboat never leaves it (`route` with `'boat'`). The ground under the water is only lowered for the eye (`sinkBed`), the engine keeps it level. `oil` makes slicks that burn like grass. The fireboat comes free with every harbor call, never runs dry, and does nothing until the player uses it: left to itself it won the call for somebody who did nothing.
- **Streak and turbo:** every flame the player's own hose puts out counts (`knock`, `runTick2` in `round.js`): an opening of a building, or a 3 m patch of ground that was burning under the spray. `TURBO` says how long a streak lasts and what fills the bar. Turbo is 6 s of stronger water that does not run down. Units working by themselves never count.
- **Badges:** calls won per place (`S.won`, `BADGE_AT`): bronze, silver, gold.
- **Ruins:** when only lost buildings still burn and nothing else is in danger, the call ends after a few seconds (`this.ruins`).
- **Three calls to choose from:** after three cleared calls, `board` offers the next story call, an extra one and a tough one with double pay (`extraCall`). The three are in three different places. They are made by `shiftCall`, plus one or two `TWISTS`. Every tough one won makes the next harder (`S.hard`). An offer stays until it is won. `node extra-calls.js` checks that they are fair.
- **Gas leaks:** `leak: 1` on a call puts a red wheel at the burning building (`L.valves`, `round.valves`). While the gas is on, the flames are blue (`vk` 9 in the flame shader) and water cannot bring them below about a third (`gasOn` in `jetTick`). A tap on the wheel sends a runner (`turnOff`, 2.4 s there); after 25 s one goes unasked, so nobody gets stuck.
- **Gold helmets:** a call with three stars can be played again, harder (`goldCall`: `h` + 5 and one fixed twist), for a helmet (`S.gold`). The map shows them.
- **Today's call:** `dailyCall(day)` makes the same call, with the same lent team, for everybody on that date. The first win of the day pays extra; after that it is about the best time (`S.daily`, `S.dailies`). It never changes what the player owns.
- **Diary for the test:** `S.log` counts days, calls and seconds, and the settings page shows it to grown-ups. It never leaves the device.
- **In the app:** `APP` in `core.js` is set. Each save also goes to the app, which hands it back as `SAVED` if iOS has cleared the web storage. The arcade button is hidden.
- **Dispatch:** crew 1 always goes. `dispatchCap` says how many more: one per alarm (`alarms`, from `h`), plus the radio upgrade. `suits` rates each unit for a call and gives the few words on its button. A unit left at home is `null` in `crews` or `bays`, so ids stay the same.
- **Safety:** crews step back when the heat passes a share of `u.tol`, and only shelter if caught.
- **Goals:** three per call, first one needed to pass. Kinds are in `goalText` and `goalMet`.
- **Difficulty:** `h` on each call, and `WK_` in `round.js` (how much weaker water gets as `h` rises). `AUTO` and `HIT` are how much water does when a unit aims alone and when the player picked the target.
- **Saves:** `localStorage` keys `firehouse.v4` and `firehouse.sound`. If the shape changes, add a step that upgrades old saves. Never drop them.

## What Chris has asked for

Keep these when you change things:

- Feel like a commander. Orders are obeyed at once and interrupt whatever a unit was doing.
- One fixed view with no camera to move. Nothing covers the map: messages, countdown and bonus stay in the bottom panel.
- Digging is for before the fire only, with a limit. During the fire it is all about water.
- Active play: holding the hose is the strongest thing there is, the game teaches it, and its upgrades are big and permanent.
- Fighting a house fire must be clear: see where the water lands on the building, and know where to aim.
- See what is wet, like the wind can be seen. The finger must not hide what it is spraying.
- Details about the call first, then choose who goes. Always crew 1, plus a few more; bigger fires allow more.
- Up to three crews of three. One training upgrade improves all of them.
- Different places that really look and feel different: city, countryside, deep forest, a town, boats. No school bus rescue.
- It should feel good: streaks, turbo, paper in the air when the fire is out.
- The upgrade menu must stay calm: three cards, few words.
- No more than three crews, and nobody has to be sent in to rescue people.
- A reason to keep playing for 5 to 10 hours: ranks, a station that fills up, and calls that keep changing.
- Every upgrade must be worth buying, and different calls should suit different tools.
- A building that was already burning never counts against you.
- Few random pop-up fires. Hot spots shrink and fade so you can see which matter.
- Wind you can see: gusts bend grass and trees and carry embers.

## Try it and test it

From the repo root, `python3 -m http.server 8123`, then open `http://localhost:8123/firehouse/`.

In the browser console, `game` gives you the running game: `game.S` (save), `game.round`, `game.load(8)` (call 9, counting from 0), `game.S.money=5000;game.station()`.

```bash
# a full session with real touches on a small phone screen; each part must end with: errors []
for k in 1 2 3 4 5 6 7 8 9; do python3 firehouse/dev/touch-test.py $k & done; wait
# pictures of any moment, in /tmp/t0.png and so on
python3 firehouse/dev/shots.py 390 844 "await go(8,'crew:2:2 brush engine',{saw:1});tk(20)"
```

The bots need only node:

```bash
cd firehouse/dev/bots
PACE=6 SLOP=.25 node campaign.js hero      # a whole campaign with one wallet, hose card first (also: half, crews, trucks, cheap, random). EXTRA=1 adds an extra call between two story calls
node extra-calls.js 3 8 4                  # extra and tough calls in chapter 3: 8 of each, after 4 tough ones won
PACE=6 SLOP=.25 ./spread.sh                # five campaigns side by side, a few minutes
node upgrades.js 3 4                       # what each upgrade is worth in chapter 3, four tries each
node orders.js                             # do units do as they are told?
node house.js                              # a fire inside a house: how long each way of aiming takes, and whether the ring is right
node safety.js                             # do crews keep clear of the fire?
node night-shift.js                        # how long the night shift lasts
```

`PACE` is seconds between orders and `SLOP` is how often the bot does something silly. 6 and .25 stand for an average player. `HOLD` (default .6) is the share of the time the bot holds the hose, 0 for a player who only gives orders, `AIM` is how many metres off it points, and `GLOW` (default .6) is how often it aims for the flames shooting out of a house, not just the house. Bots choose who to dispatch with `suits`; `ALL=1` sends everybody.

Last measured, before some small easing of the first chapters: about 57 of 75 stars on average over a campaign. Orders to go somewhere: 106 of 106 followed. Orders to spray: 72 of 81 within 9 seconds, and the rest were mostly too hot to reach. Crews trapped in 30 hard calls: 0. Swings of 3 to 5 stars between runs are only luck.

Everything so far was tested with bots and simulated touches in a software-rendered browser. Speed and feel on a real iPad have not been measured.

## Changing the engine

Only for new fire, water or physics behaviour. Sources are `dev/engine/engine.cpp` and `fire.inc`, and `dev/engine/build.sh` says what it needs. Functions marked `X` are what JavaScript can call, so never name a variable `X`. Rebuilding the current source gives exactly the current `engine.js`.

## Ideas not built yet

- A gentler mode for a six-year-old: less reading, no losing, slower fires.
- Read the short briefings aloud.
- An airport chapter: a plane on the runway, burning fuel, many people to get out.
- Music.
- Things the rank could bring into the calls themselves, such as the dog riding along.

## Changing or adding a model

```bash
pip install bpy==5.2.6 pillow                 # Blender as a Python package, needs Python 3.13
python firehouse/dev/models/build.py engine   # one model; without a name, all of them (10 seconds)
python firehouse/dev/models/pictures.py truck # its picture in the menu; without a name, all (a minute)
python3 tools/build-offline.py
```

- Front is `+y`, up is `+z`, one unit is a metre. A model is a dict of parts, and each part can turn round its own pivot.
- Paints are in `PAINT` in `kit.py`. The game can repaint any of them: `toy('car0', { paint: '#c8462f' })`.
- Doors, windows, chimneys and roof edges are put on houses by `trimHouses` in `js/toys.js`. Every one of them belongs to one piece of the wall or roof, so it burns and falls with it.
- Poses are in `pose` in `js/toys.js`: walk, spray, dig, saw, cheer, help, hot, and waiting.
