# M752F TIME CODE FRAME and M752N GNSS / NTP COMPARE: the TIME FRAME buckets

The XTM's **TIMING ▸ TIME FRAME** buckets (`#timeframe`). Two modules that talk to the Ward-Beck Audio Tap, the core:

| Module | Width | What it is |
|---|---|---|
| M752F | 10 | Time code frame: a front panel over twenty half-width cards |
| M752N | 5 | GNSS / NTP compare: the phone's satellite time and a 1PPS from it, against NTP |

Each face wears the theme it is shown in: the brand top left is the theme's (LEITCH, WBS or MR), and the plate, the
bands, the screens and the keys take the theme's colours. Under LEITCH the panels are charcoal with cerulean bands and
red dots; under Ward-Beck, orange bands and green dots; under McCurdy, burgundy bands and amber dots.

## M752F TIME CODE FRAME

**The front panel**

- **The display**, four lines. The home page shows the reference that the Tap's clock follows, the NTP offset, the
  date (`18 DEC 2026|59`) and UTC. The page of the picked generator shows its rate, its reference, RUN and its timecode.
- **The keys.** F1: the home page. F2: the picked generator's page. ESC: home, with nothing picked. In the diamond,
  ◀ ▶ pick TCG 1 … 8, ▲ ▼ step its rate and OK turns its RUN on or off.
- **The lamps.** REF TIME: the clock follows the NRC over NTP. TIME SERVICE: a generator runs. NETWORK: the Tap answers.
  ALARM: no Tap, or the clock does not follow the NRC.

**The cards, left to right**

| Card | Width | What it shows | From the Tap |
|---|---|---|---|
| PTP-RX 1-4 | ½ each | The first four PTP clocks heard: GM, RX, the identity, domain, class, PTP − NTP in µs. A clock no longer heard says GONE. | `GET /api/aoip/multicast` → `.ptp.clocks` |
| NTP 1, NTP 2 | 1 each | time.nrc.ca and time.chu.nrc.ca as the Tap's NTP query finds them: state, offset, delay, stratum, when it answered. PRIMARY on the one the clock follows. | `GET /api/ntp` → `.probes`, `.nrc_servers` |
| CHANGE | ½ | The changeover: which NRC server leads. Neither: ALARM, and FIX shows the Tap's commands that make the clock follow the NRC. | `GET /api/ntp` → `.fix` |
| WATCH | 1½ | Two LTC readers (the Tap's TC-R receivers 1 and 2, the same as TIMING ▸ LTC), their timecodes and B − A in frames and ms | `GET/POST /api/ltc` → `.reader`, `.reader2`, `.compare` |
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

## Licence

Apache 2.0: see [LICENSE](LICENSE) and [NOTICE](NOTICE).
