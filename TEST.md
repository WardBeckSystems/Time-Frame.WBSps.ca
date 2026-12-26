# Test: TIME FRAME

## Automated test

From a clone of this repository alone: `node test/run.mjs` (it fetches the shell that
[module-interface.json](module-interface.json) names and writes `test/results/`; the guide is "Test a module" in the XTM's
[docs/SDK.md](https://github.com/WardBeckSystems/XTM.WBSps.ca/blob/main/docs/SDK.md#test-a-module)).

Run this command in the XTM ([XTM.WBSps.ca](https://github.com/WardBeckSystems/XTM.WBSps.ca)):

```sh
node tools/module-test.mjs Time-Frame.WBSps.ca
```

The command uses [test/module-test.json](test/module-test.json). It checks these items:

| Check | What it checks |
|---|---|
| The XTM, headless, on SYNCHRONIZATION ▸ TIME FRAME | The M752F: 8 TCG cards, the 4-line display, 4 PTP-RX screens of 5 lines, 2 NTP screens of 5 lines, the 2 WATCH picks |
| Its second bucket | The M752N: its 9 keys and its 5 window lines |
| `GET /api/ltc` (only when the Tap answers) | The keys `running`, `ntp`, `rates` |
| `GET /api/ntp` (only when the Tap answers) | The keys `synchronized`, `nrc_servers`, `probes` |

## Test by hand

1. Open the XTM on SYNCHRONIZATION ▸ TIME FRAME in each theme: LEITCH, Ward-Beck.com, Ward-Beck.ca, McCurdyRadio.ca and
   McCurdyRadio.com. Make sure that the brand top left is the theme's and that the bands and dots change colour.
2. With the Tap running, make sure that NETWORK is lit and that the display shows the date and UTC. If the clock
   follows the NRC, REF TIME is lit and NTP 1 or NTP 2 lights PRIMARY.
3. Press ▶ on the front panel. Make sure that TCG 1 glows and that the display shows its page. Press ▲ and make sure that
   the rate steps on the card and on the display. Press OK and make sure that its RUN lights, and that SYNCHRONIZATION ▸ LTC shows
   the same generator running. Press OK again to stop it.
4. On WATCH, pick a running LTC for A and for B. Make sure that both lock and that B − A shows frames and ms.
5. Turn the speaker down. Press SPK on a running TCG: the display must blink the yellow warning. Press it again: LTC
   plays. Press it once more: it stops.
6. On a phone over HTTPS, press RECEIVE on the M752N and allow the location. Outdoors, make sure that SAT TIME lights,
   then read GNSS − NTP (or GNSS − WEB with no Tap) on COMPARE.
7. Press DELAY, then DIGIT and UP. Make sure that the delay steps and that GNSS − NTP moves by it. ZERO clears it.
8. Turn the speaker down. Press 1PPS: the display must blink the warning. Press it again: one click plays each second.
   Press it once more: it stops.

Last test by hand: not recorded yet.
