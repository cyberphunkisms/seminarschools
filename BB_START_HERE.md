# BookwormBurrows entry point

Read the complete current records before answering a BB ownership question or running a game.

| File | Current role | Current source |
| --- | --- | --- |
| MC* / ModuleCanon | Reusable teaching modules, source dossiers and preparation, including Thank You, Ma’am | `polymyth/modulecanon/index.html`, `mc-cc-bb-substrate-boundary` and `mc-thank-you-maam` |
| BB* / BookwormBurrows | Game mechanics and instructions for play | `polymyth/bookwormburrows/index.html`, `dm-115` |
| CC* / CampaignCodex | A particular party’s accepted playthrough state and history | `polymyth/campaigncodex/index.html` and that party’s identified saved record |

The reusable Thank You, Ma’am dossier is `polymyth/modulecanon/thank-you-maam.json`. Its preserved `cc-cmp001-*` identifiers locate original records. The current MC routing governs their ownership. The historical boundary assigning all reusable campaign material to CC remains preserved under its explicit superseded status. Actual saved party records remain in CC.

A fresh journey starts aboard the Rainbow ship with the characters leaving their chambers and the holographic beam showing their creation. Use `dm-115` for the sequence and `mlx-954` for the Mindflayer’s temptations and the earworms. The players choose their party name before the room carries them into the selected world. Pass their chosen name with `--bb-party-name` when preparing the crossing. If the party has a saved session, use its recorded position and pending action.

## Writing the parchment correspondence

For private authorial work on the spirit, use the current BB* brief at `EDITABLE_MASTERS/BOOKWORM/private-authorial-brief.json`. Keep that brief out of game-facing material.

Read the complete current BookwormBurrows record at `polymyth/bookwormburrows.txt` before drafting. Start with `dm-113` for the writing and review check and `dm-115` for the parchment path. Follow the owners named there for character development, source constraints, teacher-developed quests, seminar, collective XP, items and the continuing threat. A prepared character card is the handoff for the separate Session Zero route. In the parchment route the character can keep taking shape after the ship opening.

Read `UPDATE_SOURCES/BB_PARCHMENT_CHARACTER_CONTINUATION_2026-11-02/source.json` and `EDITABLE_MASTERS/BOOKWORM/Bookworm_Burrows_Writing_Draft.docx` before revising. Check each parchment for an event that earns the prompt, a reply that can change the traveller and a way the actual reply can affect what happens next. Test the first parchment, a set of pages and the whole sequence. Keep pedagogical sources in their proper layer.

Use the current request to build a task-specific reading.

```sh
npm run build:ai-access-pack -- --query "THE ACTUAL REQUEST"
```

The reading includes complete current owners before ranked excerpts. For a contextual command such as `NEW GAME GO`, pass `--bb-prior-query` with the actual earlier request and `--bb-module mc-thank-you-maam` only when the conversation establishes that module. A new game creates a fresh run. Resumption requires `--bb-session` with the identified saved CC record and `--bb-party` with the selected party.

If code cannot run, follow `polymyth/mephistodata-activation.md`, especially its BB ownership and startup instructions. Read the complete owners and required preparation records. An ownership question leaves play paused. An explicit start already given remains valid. A requested three-person demonstration uses three fictional wormcard characters. Source characters remain source characters, and the module’s current opening controls over older templates.

The saved rules and tests verify this package’s retrieval and structural checks. The receiving AI must load the current sources and apply them to its actual answer or narration. External host invocation and live gameplay remain separately unverified.
