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
