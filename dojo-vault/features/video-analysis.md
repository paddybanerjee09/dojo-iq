# Local video analysis

## Athlete journey

From Home choose **Analyze Video**, then pick one mode. The picker starts unselected. A mode change discards incompatible selections. Pick an MP4, MOV or WebM, preview the silent proxy, set the analysis range, correct the training details and find a clear frame. Click a numbered candidate or draw a box. A different timestamp adds an anchor. Red identifies You, blue identifies a second person and gold outlines equipment. Review the short tracking preview and consent to saving in the chosen folder.

| Mode | Selections | Evidence |
| --- | --- | --- |
| Shadowboxing | You | Attempts, movement, guard changes and repetition consistency. No hit rates. |
| Bagwork | You and bag | Visible separation, approach and bag reaction with camera, prior swing and bystander checks. |
| Padwork | You, holder, first pad and optional second pad | Separate pad tracks anchored to appearance and gated by wrist location. Holder movement and obscured pads can leave contact unresolved. |
| Sparring / Fighting | You and opponent | Per-actor lanes and statistics. An attempt can have multiple visible defenses or no observable outcome. Protective contact does not establish scoring. |

Review the same video from Directory or Timeline. Click an event or statistic to seek with pre-roll. Review unresolved intervals with **Adjust tracking**. Add an anchor near a loss or remove a wrong one, then reprocess. Edit a label, outcome or defense, record a missed event, confirm or remove an estimate. Event edits replay against original measurements. A retry retains matching edits without transferring ambiguous ones. The database submission time remains unchanged. AI results become stale after revision.

## Implementation

- [UI and contract](../../src/features/workspace/analysis/) use Zod. The [schema exporter](../../scripts/analysis-schema.mjs) supplies JSON Schema to the [Python validators](../../worker/contract.py). A lightweight state request reports true job stages. The replay canvas requests approximately four seconds of frame data at a time.
- [Media](../../worker/media.py) uses PyAV's libavformat and decoder for probing, PTS and display rotation, plus a pinned separate FFmpeg executable for H.264 conversion. Presentation times are relative to the first video frame. The full recording is retained even when the analysis range is shorter. The proxy is silent and may be downscaled.
- [Model manifest](../../worker/models.json) pins upstream releases, SHA-256 and sizes. [Inference](../../worker/inference.py) runs ONNX Runtime. RTMDet-nano uses a padded 320×320 BGR input. RTMPose-m WholeBody uses 192×256 RGB crops. Retain COCO body points 0–16 and feet 17–22. The minimum of the SimCC axis peaks is an observation score. Weak points are hidden.
- [Tracking](../../worker/vision.py) combines motion, overlap, transient clothing appearance, pose continuity and assignment margins. There is no face matching. It follows explicit anchors backward in bounded blocks and forward in time. Optical flow and local template matching follow the marked equipment. Background motion, cuts, blur and zoom inform usability. Long losses require a fresh anchor. Crowded backgrounds and overlapping pads can cause drift.
- [Pipeline](../../worker/pipeline.py) uses source PTS at up to 30 samples/s and revisits short high-rate candidate windows at source rate. It caches original events and compressed tracks by settings and model identity. A new anchor can narrow recomputation between unchanged anchors. The latest successful cache supersedes the previous one.
- [Trajectories](../../worker/trajectories.py) smooth only adjacent reliable samples. Geometry is projected in frame space. Distances use median shoulder-to-hip scale per continuous track. A reference posture uses quiet median landmark positions up to 0.25 s before onset. Missing returns are omitted. Camera angle and occlusion limit interpretation.
- [Event rules](../../worker/events.py) use extension peaks, motion reversals and recovery. [Interaction rules](../../worker/interaction.py) look for approach, target reaction and visibility around projected proximity. Defense is evaluated independently. A partial action may be visible when contact is unknown. [Statistics](../../worker/event_summary.py) include contributing IDs and exclusions. Rates exclude unknown and inapplicable outcomes. Compare like actions with similar views. These rules cannot determine force, intent, injury, true depth or scoring.

## Data handling

[Decision 0004](../decisions/0004-local-video-analysis.md) defines the local boundary. Worker files live in %LOCALAPPDATA%/DojoIQ/analysis-v1, separated by authenticated owner and generated video ID. Models live under %LOCALAPPDATA%/DojoIQ/models. The worker runs a single inference queue. The web app uses the athlete's normal session and private training-videos bucket. No new tables, public URLs, service keys or inference credentials in the client are needed.

Cancelling a draft removes its source and proxy. Abandoned drafts expire after 24 hours at startup or the hourly sweep. Cancelling submitted work stops inference and removes partial artifacts. The saved recording, configuration and any last successful report stay available for retry. Deleting in the local library removes local files, private Storage object and metadata. A deletion elsewhere is reconciled on a subsequent authenticated local workspace load. Offline copies and independent backups remain subject to the computer owner's retention policy.

[Interpretation](../../worker/interpretation.py) uses the [Responses structured output API](https://developers.openai.com/api/docs/guides/structured-outputs) with [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) by default. Each opt-in allows up to 24 sampled events, 16 relevant summaries and, only under separate consent, at most two isolated, masked and blurred forearm crops. The whole recording, notes, discipline, identity, filenames and private URLs stay out of the request. Crops can retain identifying features. The worker limits serialized measurements to 32,000 characters and output to 900 tokens, with a 25-second SDK timeout and no automatic retries. Storage of the response is disabled. [OpenAI retention controls](https://developers.openai.com/api/docs/guides/your-data) still apply. Cancellation cannot retract data already sent.

Invalid references, stale output and unsupported claims fail closed. Prose checks are heuristic. A human should verify interpretations against the linked footage. There is no training on stored videos or edits.

See [Windows setup and verification](../../README.md#local-video-analysis) and [reference checks](../research/analysis-baseline.md).
