# ADR 0004: Recorded audio with the Kokoro voice model

Status: Accepted. Date: 2026-12-16.

## Context

The team test session found that the voices of the browser sounded bad, and they change from phone to phone.

## Decision

The texts are recorded as MP3 files with the Kokoro voice model (`kokoro-onnx`, voice Heart, `af_heart`), on a computer of the team, with `scripts/prado/record_audio.py`. Only the MP3 files are published. The voice of the phone stays as the reserve for a text without a recording.

## Alternatives

- The voice of the browser alone, as before.
- A paid voice service: cost per text and an external service.

## Consequences

- The same sound on every phone, with no cost per text and no external service during the visit.
- More files to serve with the app.
- After changing a text, the script records again only what changed. The voice model is not a dependency of the app.
