# Local analysis baseline

Checked 2026-12-13 on Windows, Intel Core 5 210H, 16 GB RAM, GeForce RTX 3050 laptop GPU with 6 GB VRAM. ONNX Runtime 1.24.4 ran RTMDet-nano person and RTMPose-m WholeBody on DirectML adapter 1. [Manifest](../../worker/models.json) and [worker requirements](../../worker/requirements.txt) pin the files.

## Development samples

One short interval per mode was reviewed visually before predictions. These same clips informed tuning. They provide a reproducible engineering check, with no independent evaluation set. Times are approximate, measured from the first source frame. The manual reference describes apparent movement. There are no instrumented impact labels.

| Mode and interval | Manual observation | Integrated result | Usable time by role | Gaps across roles | Runtime |
| --- | --- | --- | --- | --- | --- |
| Shadowboxing, 0–9.98 s | Foreground athlete in guard with moving bystanders. No clear attempts | No attempts | You 9.98 s | 0 | 28.12 s |
| Bagwork, 0–2 s | One left punch, apparent first touch at 0.60 s | One straight at 0.60 s, likely bag contact | You and bag 2 s each | 0 | 6.40 s |
| Padwork, 0–3 s | One kick near 2.00 s, rope near the target | One partial kick at 1.802 s, contact unknown | You 2.83 s, holder 3 s, pads 2.67 s and 1.62 s | 8 | 10.38 s |
| Sparring, 7.05–8.95 s | Punch near 7.25 s and kick near 7.88 s by the selected athlete | Missed the obscured punch. Provisional kick at 7.758 s, contact unknown | You 1.60 s, opponent 1.80 s | 8 | 14.69 s |

Four manually observed attempts produced three matched candidates, one miss and no extra attempts on these segments. Two outcomes remained unknown. The kick markers led the estimated peaks by about 0.20 and 0.12 s. The partial markers correspond to last supported motion. They do not estimate impact time. No person swap was apparent in the reviewed intervals. Equipment drift, ambiguous crossings and missed movements remain possible. Real opponent attempts in both directions, defensive effectiveness, bag misses and pad impacts need further annotated material. A still guard is a negative control, not a representative shadowboxing round.

Warm-model times include tracking, event derivation and local cache creation for the selected range. Peak process working set across the four runs was 565 MiB. A separate two-second 1080p smoke check found four people and 60/60 usable samples for the selected athlete on DirectML (10.2 s, 491 MiB) and CPU (46.3 s, 324 MiB). Machine load differed between runs. A synthetic 180 s 1080p30 conversion produced 31,852,705 bytes of 720p H.264 in 131 s under load and preserved the final seek.

A separate full-duration inference check used 180.000 s of licensed Boxing training repeated at 1920×1080, 30 fps. Processing the resulting 98,819,794-byte H.264 source took 617.79 s while other tests shared the laptop. The process peaked at 536.5 MiB of working set. The selected person had 179.83 s usable across the recording, five short gaps and no attributed attempts. This stresses sustained processing and retention of timestamps. Repeating one scene does not test accuracy across a full round of distinct exchanges.

## Licensed sources

The local excerpts use the first 12 seconds or less of each source, silently downscaled to 960×540. No clips or generated tracks are committed. Credit and licenses apply to each respective excerpt.

- Evworo, [Boxing training](https://commons.wikimedia.org/wiki/File:Boxing_training.webm), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- UncleSamPatriot, [Boxing Heavy Bag Analysis](https://commons.wikimedia.org/wiki/File:Boxing_Heavy_Bag_Analysis.webm), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Benoît Prieur, [Thierry Gilletto et Axelle Clerc Berthilier à l'entraînement, 2](https://commons.wikimedia.org/wiki/File:Thierry_Gilletto_et_Axelle_Clerc_Berthilier_%C3%A0_l%27entra%C3%AEnement_-_2.webm), [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- Christophe95, [Muay Thai in Lamai](https://commons.wikimedia.org/wiki/File:Muay_Thai_in_Lamai.webm), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Reproduction

After [setup](../../README.md#local-video-analysis), run in PowerShell. The fixture script checks original SHA-256 digests before processing. Keep these temporary excerpts outside the repository.

```powershell
$env:DOJO_FIXTURES = Join-Path $env:TEMP "DojoIQ-check"
$env:DOJO_TEST_BAG = Join-Path $env:DOJO_FIXTURES "Boxing_Heavy_Bag_Analysis.webm.mp4"
.\worker\.venv\Scripts\python.exe worker\fixtures.py $env:DOJO_FIXTURES
.\worker\.venv\Scripts\python.exe worker\reference.py $env:DOJO_FIXTURES
.\worker\.venv\Scripts\python.exe -m pytest worker -q
```

For isolated browser tests, stop any launcher using the HTTPS preview directory. Start `node tests/analysis-fixture.mjs` in a second terminal. Wait for Next to announce readiness at https://localhost:3067. The fixture supplies synthetic cookies and an in-memory Supabase protocol double on 3068. Its real worker on 8767 uses a temporary data directory. In the first terminal with Chrome installed, run `node tests/analysis-browser.mjs bagwork`. Repeat with `shadowboxing`, `padwork` and `sparring`. Stop the fixture with Ctrl+C. All four browser journeys completed. The tests deliberately add a missed event to the quiet clip and change the outcome on the others to exercise editing. Each reopens the report from Directory and Timeline and checks rename, move and deletion. An independent worker test opens a corrected report from a fresh Python process with a new launch secret. The table reports original detections.

[Controlled temporal tests](../../worker/test_events.py) cover hidden gloves, moving targets, camera motion, protective contact, evasion, both actor directions, corrections and exclusions. [Vision checks](../../worker/test_vision.py) combine generated VFR media with simulated subjects for crossings, camera cuts and re-anchoring. [Interpretation checks](../../worker/test_interpretation.py) use an offline SDK double. None of these establishes real-world accuracy.
