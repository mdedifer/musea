# ADR 0006: The visitor does not choose a museum

Status: Accepted. Date: 2026-12-10.

## Context

A visitor who opens the guide is already in a museum. A home page with a list of museums is a step that gives them nothing.

## Decision

Each museum has its own address and its QR code at the entrance (`/prado`). The root address opens the only published museum; with more than one, it asks for the QR code. The list of museums goes out of the scope.

## Alternatives

- A home page with the list of museums, as first planned.

## Consequences

- FR-01 is rewritten, and NFR-02 is measured on the welcome of the museum.
- The URLs become a contract: they are printed in QR codes.
