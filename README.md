# M752F TIME CODE FRAME and M752N GNSS / NTP COMPARE: the TIME FRAME buckets

<!-- made:top -->
| Module | What it does | Live module | Archive document | Core code |
|---|---|---|---|---|
| **M752F Time Code Frame** | PTP READERS, THE NRC'S NTP, TWO LTC READERS COMPARED AND EIGHT LTC GENERATORS IN ONE FRAME | [#timeframe](https://xtm.wbsps.ca/#timeframe) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/Time-Frame.WBSps.ca/tree/main/web) |
| **M752N GNSS / NTP Compare** | THE PHONE'S SATELLITE TIME AND ITS 1PPS AGAINST NTP | [#timeframe](https://xtm.wbsps.ca/#timeframe) | new; from [M752](https://github.com/WardBeckSystems/MODULES.COMMUNICATION.M752-Strobe-Generator) | [web](https://github.com/WardBeckSystems/Time-Frame.WBSps.ca/tree/main/web) |
<!-- /made:top -->

The XTM's **SYNCHRONIZATION ▸ TIME FRAME** buckets (`#timeframe`). Two modules that talk to the Ward-Beck Audio Tap, the core:

| Module | Width | What it is |
|---|---|---|
| M752F | 10 | Time code frame: a front panel over twenty half-width cards |
| M752N | 5 | GNSS / NTP compare: the phone's satellite time and a 1PPS from it, against NTP |

Each face wears the theme it is shown in: the brand top left is the theme's (LEITCH, WBS or MR), and the plate, the
bands, the screens and the keys take the theme's colours. Under LEITCH the panels are charcoal with cerulean bands and
red dots; under Ward-Beck, orange bands and green dots; under McCurdy, burgundy bands and amber dots.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M752F Time Code Frame

#### What it is for

The M752F puts all the timing of a plant in one frame: PTP readers, NTP servers, timecode readers and eight timecode generators. Use it to see in one place if the time is right, and to start timecode.

#### How it works

The Audio Tap gives the frame its data. The PTP (Precision Time Protocol) cards show the clocks that it hears on the network. The NTP (Network Time Protocol) cards show the two time servers of the NRC (National Research Council Canada). The CHANGE card shows which of them this computer follows. The WATCH card reads two timecodes and compares them. The eight TCG (timecode generator) cards start LTC (Linear Timecode) at a rate and a reference. They are the same generators as in the TIMECODE view: two cards with one rate and reference are one generator.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Display** | Shows REF, the NTP offset in ms, the date and UTC on the home page. It shows the picked generator on its own page. |
| 2 | **F1** | Goes to the home page. |
| 3 | **F2** | Goes to the page of the picked generator. |
| 4 | **▲ and ▼** | Change the rate of the picked generator. |
| 5 | **◀ and ▶** | Pick a generator, TCG 1 to TCG 8. |
| 6 | **OK** | Starts and stops the picked generator. |
| 7 | **ESC** | Goes home and picks nothing. |
| 8 | **1PPS** | Plays one click each UTC second on this computer. The first push warns you, and the second push within 6 s plays. |
| 9 | **10PPS** | Does the same with ten clicks each second. |
| 10 | **REF TIME, TIME SERVICE, NETWORK and ALARM** | REF TIME is lit while the clock follows an NRC server. TIME SERVICE is lit while a generator runs, NETWORK while the Audio Tap answers. ALARM shows a fault. |
| 11 | **PTP-RX 1 to 4** | Show one PTP clock each: its identity, domain, class and its difference from NTP in µs. GM is lit for a grandmaster, and RX while messages come. |
| 12 | **NTP 1 and NTP 2** | Show the servers time.nrc.ca and time.chu.nrc.ca. The screens give the state, the offset and delay in ms, the stratum and the time of the last answer. |
| 13 | **CHANGE** | Lights NTP 1 or NTP 2 for the server that the clock follows. ALARM is lit when it follows neither. |
| 14 | **FIX** | On the CHANGE card, only when the clock follows neither server. Opens the commands that make this computer follow the NRC servers. |
| 15 | **WATCH** | Reads LTC A and LTC B from its two lists and shows B − A in frames and ms. The lists are the receivers of the M752R too. |
| 16 | **TCG 1 to 8** | Are the generators. ▲ and ▼ set the rate, and ◀ and ▶ set the reference: UTC, COMP or OFFS. RUN starts the generator. |
| 17 | **SPK** | Each TCG card has one. Push it twice within 6 s to hear the code on this computer. |

#### How to check that the plant time is right

1. Push F1.
2. Look that REF TIME is lit and ALARM is dark.
3. Read the NTP offset on the display.
4. Read the PTP−NTP difference on the PTP-RX cards.

**Result:** The clock follows an NRC server, and you know the difference of each PTP clock.

#### How to start a generator from the front

1. Push ◀ or ▶ until the display shows the TCG that you want.
2. Push ▲ or ▼ until the rate is right.
3. Push OK.
4. Look at the RUN lamp of that card.

**Result:** The generator runs, and TIME SERVICE is lit.

#### How to compare two timecodes

1. Pick the reference at LTC A on the WATCH card.
2. Pick the other code at LTC B.
3. Look that lamps A and B are lit.
4. Read B − A.

**Result:** The card shows the difference in frames and in ms.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| ALARM on the CHANGE card is lit. | The clock of this computer follows neither NRC server. | Check the network. If the card shows FIX, push it and follow its commands. |
| A PTP-RX card says NO PTP. | The Audio Tap hears no PTP clock for this card. | Check that the PTP clock is on the same network. |
| RUN of the 100 UTC card cannot be pushed. | This is the house timecode, and it always runs. | Pick another rate if you need a generator to stop. |
| The keys are dim and the screens say NO TAP. | The Audio Tap does not run on this computer. | Start the Ward-Beck Audio Tap. |

#### Good to know

- A change on a TCG card that runs also shows in the TIMECODE view.
- The zone of OFFS is picked on the M752G with the same rate.

### M752N GNSS / NTP Compare

#### What it is for

The M752N takes the time from the satellite receiver of a telephone or tablet and compares it with network time. Use it to check the clock of a computer in a place where you have no other reference.

#### How it works

GNSS (Global Navigation Satellite System) is the common name for GPS and similar systems. The browser gives the module a position with a time stamp. After five good fixes in a row the module is locked. It then compares satellite time with NTP (Network Time Protocol). If the Audio Tap says that NTP keeps the clock of this computer, that clock is the reference. If not, the module asks a time server on the web. The receiver gives its time late, and DELAY corrects this. The module does not keep or send your position.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **1PPS OUT** | Plays a click on each satellite second. It needs a lock. The first push warns you, and the second push within 6 s plays. |
| 2 | **Receiver screen** | Shows the state: OFF, SEARCHING, NO SATELLITES, PHONE CLOCK, LOCKED or HOLDOVER. FIX and NET change its page. |
| 3 | **RECEIVE** | Switches the satellite receiver on and off. |
| 4 | **FIX** | Shows the page of the fixes. |
| 5 | **NET** | Shows the page of the network time. |
| 6 | **DELAY** | Shows the delay page on the compare screen. |
| 7 | **FIX, SAT TIME, PPS and NET lamps** | FIX is lit when positions come, and SAT TIME when their stamps are satellite time. PPS flashes on each second. NET is lit while this device has a network. |
| 8 | **FAIL and LOCK** | FAIL is lit while the module has no satellite time. LOCK is lit while it is locked. |
| 9 | **Compare screen** | Shows GNSS minus network time. The other pages show the clock of this computer, the source and the delay. |
| 10 | **PAGE** | Goes to the next page of the compare screen. |
| 11 | **DIGIT** | Picks the next digit of the delay. |
| 12 | **UP** | Makes the picked digit one higher. The delay goes from 0 to 999 ms and starts at 0 ms. |
| 13 | **ZERO** | Sets the delay to 0 ms. On another page it goes back to the first page. |
| 14 | **NTP, PPS IN, SYNC and ERR** | NTP is lit when there is a reference, and PPS IN flashes on each satellite second. SYNC is lit when both times are there to compare. ERR is lit with no reference, or when they differ by more than 1 s. |

#### How to compare satellite time with network time

1. Open the XTM on a telephone or tablet with a satellite receiver.
2. Go outdoors or to a window.
3. Push RECEIVE and allow the location.
4. Wait until LOCK is lit.
5. Read the difference on the compare screen.

**Result:** The screen shows satellite time minus network time in ms.

#### How to set the delay of the receiver

1. Use a reference that you trust, and wait until LOCK is lit.
2. Read the steady difference on the compare screen.
3. Push DELAY.
4. Push DIGIT until the digit that you want is picked.
5. Push UP until the digit is right.
6. Push PAGE until the first page shows again.

**Result:** The difference is near 0 ms. This browser keeps the delay.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen says NO GNSS HERE. | This device has no satellite receiver. | Use a telephone or tablet that has one. |
| The screen says LOCATION BLOCKED. | The browser does not let this page have the location. | Allow the location in the settings of the browser. |
| The screen says NEEDS HTTPS. | A browser gives the location to a secure page only. | Open the XTM at an address that starts with https. |
| The screen stays at NO SATELLITES or PHONE CLOCK. | The fixes do not come from satellites. | Go outdoors and wait for five good fixes. |

#### Good to know

- HOLDOVER starts when no fix comes for 8 s. After 5 min without a fix the module waits for a new lock.
- The ANT connector is a drawing.
<!-- /made:manual -->

## How to use

<!-- made:use -->
Open the XTM at [#timeframe](https://xtm.wbsps.ca/#timeframe).

**M752F Time Code Frame**

1. WATCH REF TIME light: locked to time server.
2. PUSH ◀ ▶ to pick a TCG.
3. PUSH ▲ ▼ for its rate, OK for RUN.
4. PICK LTC A and LTC B on WATCH.
5. PUSH SPK twice: turn the speaker down first.
6. WATCH B − A: the two timecodes compared.

**M752N GNSS / NTP Compare**

1. PUSH RECEIVE and allow the location.
2. WATCH SAT TIME light: five fixes agree.
3. PUSH DELAY, DIGIT, UP: the delivery delay.
4. PUSH PAGE for the rest of COMPARE.
5. WATCH GNSS − NTP on COMPARE.
<!-- /made:use -->

## Ins and outs

<!-- made:io -->
M752F: in: audio; out: audio.

M752N: in: nothing; out: nothing.

It runs in the page of the XTM: no engine in the Audio Tap, so no MXL flow of its own.
<!-- /made:io -->

## API

The API (application programming interface) is that of the Audio Tap, on `http://localhost:8467`. This repository has
no routes of its own. The M752N does not need the Tap.

| Request | Body | Use |
|---|---|---|
| `GET /api/ltc` | – | The generators, the readers and the comparison |
| `POST /api/ltc` | `{"key": "29df", "ref": "utc", "active": true}` | RUN of one generator |
| `POST /api/ltc` | `{"reader": {"source": "<flow id>", "channel": 0}}` | LTC A. For LTC B, use `reader2`. |
| `GET /api/ntp` | – | The state of NTP (Network Time Protocol) and the two NRC servers |
| `GET /api/aoip/multicast` | – | The PTP (Precision Time Protocol) clocks, in `.ptp.clocks` |

LTC (Linear Timecode) has more routes: see [LTC.WBSps.ca](https://github.com/WardBeckSystems/M752G-LTC.WBSps.ca#api).

## Hooks and handles

<!-- made:hooks -->
### Face

| Export | File | What it is |
|---|---|---|
| `class CompareFace` | [web/compare.ts](web/compare.ts) | – |
| `const RUN_TO_LOCK` | [web/fixclock.ts](web/fixclock.ts) | fixes on the tenth in a row before the stamps count as satellite time |
| `const SAT_METRES` | [web/fixclock.ts](web/fixclock.ts) | a place worse than this did not come from satellites, metres |
| `class FixTimer` | [web/fixclock.ts](web/fixclock.ts) | The phone's satellite time, from its fixes. |
| `class WebClock` | [web/fixclock.ts](web/fixclock.ts) | The network reference: the best of the last few exchanges with a web time server. |
| `signedMilliseconds(milliseconds)` | [web/fixclock.ts](web/fixclock.ts) | A difference for a 20-letter line: `+123 ms`, `-4 ms`, `+12.3 s`, `---`. |
| `const SPEAKER_BASE` | [web/frame.ts](web/frame.ts) | The speaker's number for TCG number `n` is SPEAKER_BASE + `n` (the other faces use 1-8, 101-110 and 300). |
| `class FrameFace` | [web/frame.ts](web/frame.ts) | The M752F: its state, its HTML (HyperText Markup Language) and its paint. index.ts puts it in the bucket and calls `changed` to draw again. |
| `class TimeFrameView` | [web/index.ts](web/index.ts) | – |
| `const escapeHtml` | [web/look.ts](web/look.ts) | Escapes text for HTML (HyperText Markup Language). |
| `const two` | [web/look.ts](web/look.ts) | Two digits. |
| `const lampHtml` | [web/look.ts](web/look.ts) | A lamp: `tone` green, red, yellow or blue; `id` names it for the paint (data-tf-lamp). |
| `const lampCell` | [web/look.ts](web/look.ts) | A lamp with its legend under it. |
| `const dotLine` | [web/look.ts](web/look.ts) | A screen line of `cols` letters, named by `attr` (data-…). |
| `themeInk(element)` | [web/look.ts](web/look.ts) | The theme's ink for the screens. |
| `class Screens` | [web/look.ts](web/look.ts) | Writes the screens, each only when its text or ink moved. |

`data-*` handles (the code looks for them): `data-ltc-rx`, `data-tf-close`, `data-tf-copy`, `data-tf-diff`, `data-tf-fix`, `data-tf-front`, `data-tf-gen`, `data-tf-lamp`, `data-tf-lcd`, `data-tf-n`, `data-tf-n2`, `data-tf-ntp`, `data-tf-ptp`, `data-tf-rx`, `data-tf-tc`, `data-tf-tcg`, `data-tf-win`.

`data-*` marks (the face writes them; the XTM's shell or CSS reads them): `data-rack-units`.
<!-- /made:hooks -->

## Build with it

<!-- made:build -->
Build and test:

```sh
# the face, in the XTM
git clone --recurse-submodules https://github.com/WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca
npm install && npx vite
```
<!-- /made:build -->

## Reuse it

<!-- made:reuse -->
- **As a face**: the XTM mounts this repo as `Time-Frame.WBSps.ca/`. The face imports the parts that it shares (the module shell, the dot screens) from the `src/` of the XTM, so it runs inside the XTM or a page with that folder. The XTM uses it so (`src/app.ts`):

  ```ts
  mountLazy(document.getElementById('timeframeStage'), () => import('../Time-Frame.WBSps.ca/web'), (loaded, element) => new loaded.TimeFrameView(element).build());
  ```
- **Licence**: Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Keep the notices. Ward-Beck Systems is a trademark; the licence does not cover the name.
<!-- /made:reuse -->

## Test

<!-- made:test -->
The tests and the procedure by hand: [TEST.md](TEST.md). From the XTM's folder:

```sh
node tools/module-test.mjs Time-Frame.WBSps.ca
```
<!-- /made:test -->

## M752F TIME CODE FRAME

**The front panel**

- **The display**, four lines. The home page shows the reference that the Tap's clock follows, the NTP offset, the
  date (`18 DEC 2026|59`) and UTC. The page of the picked generator shows its rate, its reference, RUN and its timecode.
- **The keys.** F1: the home page. F2: the picked generator's page. ESC: home, with nothing picked. In the diamond,
  ◀ ▶ pick TCG 1 … 8, ▲ ▼ step its rate and OK turns its RUN on or off.
- **The pulse keys.** 1PPS and 10PPS: 1 or 10 pulses each second, as clicks on the speaker of this computer, on the
  UTC (Coordinated Universal Time) second. The first push shows a warning. A second push within 6 s plays. A push while
  it plays stops it.
- **The lamps.** REF TIME: the clock follows the NRC over NTP. TIME SERVICE: a generator runs. NETWORK: the Tap answers.
  ALARM: no Tap, or the clock does not follow the NRC.

**The cards, left to right**

| Card | Width | What it shows | From the Tap |
|---|---|---|---|
| PTP-RX 1-4 | ½ each | The first four PTP clocks heard: GM, RX, the identity, domain, class, PTP − NTP in µs. A clock no longer heard says GONE. | `GET /api/aoip/multicast` → `.ptp.clocks` |
| NTP 1, NTP 2 | 1 each | time.nrc.ca and time.chu.nrc.ca as the Tap's NTP query finds them: state, offset, delay, stratum, when it answered. PRIMARY on the one the clock follows. | `GET /api/ntp` → `.probes`, `.nrc_servers` |
| CHANGE | ½ | The changeover: which NRC server leads. Neither: ALARM, and FIX shows the Tap's commands that make the clock follow the NRC. | `GET /api/ntp` → `.fix` |
| WATCH | 1½ | Two LTC readers (the Tap's TC-R receivers 1 and 2, the same as SYNCHRONIZATION ▸ LTC), their timecodes and B − A in frames and ms | `GET/POST /api/ltc` → `.reader`, `.reader2`, `.compare` |
| TCG 1-8 | ½ each | One LTC generator each: ▲ ▼ its rate, ◀ ▶ its reference (UTC, COMPUTER, OFFSET), RUN in the middle, SPK | `GET/POST /api/ltc` → `.rates[].gens[]` |

- Two cards on the same rate and reference are the same generator (one flow, one transmitter): RUN on either is both.
- TC100 UTC is the house timecode. The Tap runs it always, so its RUN key is not a key.
- **SPK** plays the card's LTC on this computer's speaker. LTC is a loud, harsh buzz: the first press arms SPK and the
  display warns in blinking yellow; a second press within 6 s plays it. Press it again to stop.

## M752N GNSS / NTP COMPARE

- **RECEIVE** switches the phone's satellite receiver on or off. The browser asks for the location. Only the time stamp
  and the accuracy of each fix are used: the place is never read, kept or sent.
- **The time.** A receiver measures on a whole tenth of a second of satellite time, so the stamps of real GNSS fixes
  land on the tenth again and again. Five in a row on the tenth: SAT TIME lights. The quickest arrival in the last
  minute is the best guess; **DELAY** adds back what the delivery leaves (as a receiver's cable delay).
- **The NTP reference.** With a Tap whose clock NTP keeps (`GET /api/ntp` → `.synchronized`), it is this computer's
  clock. With no Tap (a phone), a browser cannot speak NTP, so the face asks a web time server, time.akamai.com, over
  HTTPS: eight times about a second apart, then every 15 s, only while the bucket shows. It is good to half the trip.
- **COMPARE** pages (PAGE): GNSS − NTP; the phone's own clock against both; the reference and how good it is; the delay.
  On the delay page DIGIT picks a digit, UP steps it and ZERO clears it.
- **1PPS OUT** clicks on this computer's speaker on the satellite second: press once to arm it, again to play.
- The lamps: FIX, SAT TIME, PPS, NET; FAIL and LOCK; NTP, PPS IN, SYNC, ERR (no reference, or a second apart).

## Files

| File | What it is |
|---|---|
| `web/index.ts` | `TimeFrameView`: both buckets, the polls, the frame loop |
| `web/frame.ts` | The M752F: its state, its HTML, its keys, its screens |
| `web/compare.ts` | The M752N: the receiver, the web time server, its windows and lamps |
| `web/fixclock.ts` | The arithmetic of the M752N, no page and no network: `FixTimer`, `WebClock` |
| `web/look.ts` | Lamps, screens and the theme's ink for the dots |
| `web/time-frame.css` | The look, from theme tokens (`--tf-*`); each theme sets them in the XTM's `css/themes/<theme>.css` |

The XTM mounts it from `src/app.ts` into `#timeframeStage`; `tools/view-css-plugin.mjs` loads `time-frame.css` with the view.

## MIDI 2.0

The files [midi/README.md](midi/README.md) and [midi/profile.json](midi/profile.json) give the MIDI (Musical Instrument Digital Interface) 2.0 profile. The status is draft. The manufacturer identifier 7D is for development only. A tool writes these files. Do not edit them.

This module has no plugin in the Audio Tap. Thus it is not a MIDI 2.0 device. The generators that it starts are
parameters of [LTC.WBSps.ca](https://github.com/WardBeckSystems/M752G-LTC.WBSps.ca).

## Install and deploy

The module is part of the XTM. It has nothing to install.

1. For the M752F only: [Install the Ward-Beck Audio Tap](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap#-quick-start).
2. Open the XTM on SYNCHRONIZATION ▸ TIME FRAME.

To build the XTM with a change of this repository, put the commit in the `Time-Frame.WBSps.ca` submodule. Then:

```sh
git clone --recurse-submodules https://github.com/WardBeckSystems/XTM.WBSps.ca && cd XTM.WBSps.ca
npm ci
npm run dev      # a development page on this computer
npm run build    # the site, in dist/
```

To publish the site, the maintainer runs `./deploy.sh` in the XTM. It needs the server credentials.

## Licence

Apache 2.0: see [LICENSE](LICENSE) and [NOTICE](NOTICE).
