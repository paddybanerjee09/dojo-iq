# Dojo IQ

## Purpose and audience

Dojo IQ is an individual training tool for martial artists. Its aim is to make movement analysis accessible to athletes who train without a motion capture lab, a sports scientist or a dedicated analyst. An athlete should be able to revisit a specific moment and understand what changed between attempts.

## What exists

The [public introduction](features/landing-page.md) describes the intended workflow and illustrates joint tracking on a drawn pose. The [account screens](features/authentication-ui.md) show which providers are planned. No footage is collected. There are no user accounts or analysis results in the application.

The [athlete workspace](features/athlete-workspace.md) is a development-only preview. It supports a fictional training journal, activity calendar, submission analytics, folder management and local profile and preference changes. Its records contain sample metadata only.

## Product direction

An athlete should eventually be able to review their own training video, inspect joint positions and movement patterns, evaluate technique and compare sessions over time. Pose estimation and AI-assisted interpretation are planned capabilities. Their outputs must distinguish observations from uncertain estimates. Training footage, session history and derived data are private.

## Terms

- **Session** means an athlete's training footage and its associated analysis.
- **Training date** records when practice took place. **Submission time** records when a video was logged. The submission date in the athlete's timezone determines activity and streaks.
- **Pose landmark** means an estimated body point in one frame.
- **Overlay** means a visual annotation aligned with the underlying footage.
- **Measurement** means a quantity with units and a stated method. Inferred quantities require clear labeling.

## Non-goals

Public feeds, rankings, event promotion, gamification and general-purpose chat are outside the scope. The product must not present unvalidated inferences as laboratory measurements.
