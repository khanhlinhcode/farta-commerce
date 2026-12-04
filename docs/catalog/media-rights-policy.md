# Catalog media rights policy

## Scope

Every catalog media record must carry rights metadata before it is attached to a product, variant, category, or campaign surface. Fixture records are governed examples only; they are never presented as stakeholder-owned campaign photography.

## Required metadata

- `sourceUrl`: the canonical source or internal asset location.
- `provider`: `OWNED` or `UNSPLASH` for the current governed fixture vocabulary.
- `creator`: the creator or accountable internal team.
- `license`: the applicable license or ownership basis.
- `attributionUrl`: the page that documents attribution or license terms.
- `hotlinkAllowed` and `downloadAllowed`: explicit delivery/import permissions.
- `reviewer`: the role or reviewer identity that approved the record.

## Import rules

1. Do not download internet images as part of local development or tests.
2. Do not add credentials, provider secrets, or external upload calls to fixtures.
3. Use only assets owned by FARTA or examples with an explicit Unsplash-compliant license record.
4. A record with missing or contradictory rights metadata must not be imported or hotlinked.
5. Cloudinary remains the finalization boundary for production media. The public catalog exposes only the approved media projection (`id`, URL, dimensions, and alt text), never provider credentials or internal review fields.
6. Staging fixtures must be clearly labelled as governed examples and must not be described as stakeholder campaign photography.

## Review evidence

Record the source URL, license page, permissions, reviewer, and import decision in the fixture manifest. Re-review when the source or license changes. A successful local fixture test proves metadata shape only; it does not prove stakeholder ownership, provider delivery, or production rights.
