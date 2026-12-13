# Dojo IQ

## Purpose and audience

Dojo IQ is an individual training tool for martial artists. Its aim is to make movement analysis accessible to athletes who train without a motion capture lab, a sports scientist or a dedicated analyst. An athlete should be able to revisit a specific moment and understand what changed between attempts.

## What exists

The [public introduction](features/landing-page.md) describes the intended workflow and illustrates joint tracking on a drawn pose. Athletes can [create an account](features/authentication-ui.md), complete a private profile and enter their personal workspace.

The [athlete workspace](features/athlete-workspace.md) supports private video upload and playback, folder management, activity calendars, submission statistics, and saved profile and preference changes. New libraries start empty. [Local analysis](features/video-analysis.md) lets signed-in athletes select a movement mode and the people and equipment to track. They can inspect projected measurements, review estimated events, correct labels and request optional OpenAI interpretation.

## Product direction

Future releases should validate recognition across athletes and camera views and support comparison across sessions. Shared hosting of video analysis is outside the local release. Their outputs must distinguish observations from uncertain estimates. Training footage, session history and derived data are private.

## Terms

- **Session** means an athlete's training footage and associated training details.
- **Training date** records when practice took place. **Submission time** records when a video was logged. The submission date in the athlete's timezone determines activity and streaks.
- **Pose landmark** means an estimated body point in one frame.
- **Overlay** means a visual annotation aligned with the underlying footage.
- **Measurement** means a quantity with units and a stated method. Inferred quantities require clear labeling.

## Non-goals

Public feeds, rankings, event promotion, gamification and general-purpose chat are outside the scope. The product must not present unvalidated inferences as laboratory measurements.
