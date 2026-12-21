# ADR 0005: jsQR as the fallback reader of the QR scanner

Status: Accepted. Date: 2026-12-19.

## Context

The welcome gained a QR scanner inside the guide, so a code that leads to another site is refused. The camera opens with `getUserMedia`, and `BarcodeDetector` reads QR codes in Chrome on Android, but not in Safari on the iPhone.

## Decision

The scanner uses `BarcodeDetector` where it exists and jsQR 1.4.0 (Apache-2.0) where it does not. jsQR is loaded with `import()` only when the scanner opens, as a separate file of about 46 KB compressed.

## Alternatives

- Only the camera app of the phone: it cannot refuse codes of other sites.
- barcode-detector, a maintained polyfill on zxing-wasm: its reader is about 416 KB compressed and is fetched from a CDN by default.
- qr-scanner: unmaintained since 2022.

## Consequences

- A new dependency, fixed to its version; its last release is from 2021.
- The main code does not grow.
- Without a camera or permission, the scanner offers the number of the room.
