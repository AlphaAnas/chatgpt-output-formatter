# Test coverage

The 20 most important cases for legal documents, plus 6 full sample documents.

**Last run: 2026-12-18. Cases: 9 pass, 11 fail.**
To get the current status, run `./run-tests.sh` (see [README.md](README.md)).

| Status | Meaning |
|---|---|
| ✅ | Works now |
| ❌ | Does not work. The library needs a fix |

## Decisions

- An AI intro line ("Sure! Here is your bail petition:") is removed.
- An AI closing line ("Let me know if you want changes") is removed.
- A signature block is left-aligned by default. The user can change this in a template (saved templates are a future feature).

## Cases

Automated test: `cases.test.ts`. The test name starts with the case number.
Input for manual testing: `cases/<number>-<name>.md`.

| # | Area | Case | Input file | Expected output | Status |
|---|---|---|---|---|---|
| 1 | Cleanup | AI intro line | [01-ai-intro-line.md](cases/01-ai-intro-line.md) | Line is removed | ❌ Kept as a paragraph |
| 2 | Cleanup | AI closing line | [02-ai-closing-line.md](cases/02-ai-closing-line.md) | Line is removed | ❌ Kept as a paragraph |
| 3 | Cleanup | Windows line endings | [03-windows-line-endings.md](cases/03-windows-line-endings.md) | Same output as `\n` | ✅ |
| 4 | Title | Court name as `#` heading | [04-court-name-heading.md](cases/04-court-name-heading.md) | Centered heading | ✅ |
| 5 | Title | Court name as bold line | [05-court-name-bold.md](cases/05-court-name-bold.md) | Centered subheading | ✅ |
| 6 | Title | Court name in plain CAPS | [06-court-name-plain-caps.md](cases/06-court-name-plain-caps.md) | Centered heading | ❌ Normal paragraph |
| 7 | Title | Bold label with colon (`**Facts:**`) | [07-bold-label-with-colon.md](cases/07-bold-label-with-colon.md) | Stays a paragraph | ✅ |
| 8 | Title | Section title (`**PRAYER**`) | [08-section-title.md](cases/08-section-title.md) | Centered subheading | ✅ |
| 9 | Title | Case title block (Petitioner / VERSUS / Respondent) | [09-case-title-block.md](cases/09-case-title-block.md) | 3 separate lines, VERSUS centered | ❌ Joined into 1 line |
| 10 | Text | Bold, italic, underline in a sentence | [10-inline-styles.md](cases/10-inline-styles.md) | Each word keeps its style | ✅ |
| 11 | Text | Special characters (`&`, `<amended>`) | [11-special-characters.md](cases/11-special-characters.md) | All text shows | ❌ `<amended>` is lost |
| 12 | Numbering | Numbered paragraphs (`1. That ...`) | [12-numbered-paragraphs.md](cases/12-numbered-paragraphs.md) | Word numbered list | ✅ |
| 13 | Numbering | Numbering continues after a paragraph | [13-numbering-continues.md](cases/13-numbering-continues.md) | Continues at 3, not 1 | ✅ |
| 14 | Numbering | Sub-points (a), (b) | [14-sub-points-a-b.md](cases/14-sub-points-a-b.md) | Nested list under point 1 | ❌ Joined into point 1 |
| 15 | Numbering | Bullet points under a number | [15-bullets-under-number.md](cases/15-bullets-under-number.md) | Nested bullet list | ✅ |
| 16 | Citation | Quoted case law (`> 2019 SCMR 1234`) | [16-quoted-case-law.md](cases/16-quoted-case-law.md) | Indented block | ✅ |
| 17 | Signature | Signature lines (Deponent / Name / CNIC) | [17-signature-lines.md](cases/17-signature-lines.md) | 3 separate lines | ❌ Joined into 1 line |
| 18 | Signature | Default alignment | [18-signature-left-aligned.md](cases/18-signature-left-aligned.md) | Left-aligned | ❌ Right-aligned |
| 19 | Signature | Signature word in a sentence ("Deponent states that...") | [19-signature-word-in-sentence.md](cases/19-signature-word-in-sentence.md) | Normal paragraph | ❌ Becomes a signature |
| 20 | Signature | Signature line (`______`) | [20-signature-line.md](cases/20-signature-line.md) | Line is kept | ❌ Line is removed |

## Sample documents

Automated test: `samples.test.ts`. Each sample is checked against these 6 rules:

1. Gives formatted output
2. AI intro line is removed
3. AI closing line is removed
4. No raw markdown shows (`**`, `#`, `>`, `<u>`)
5. Every numbered paragraph is kept
6. Every signature block is left-aligned

| Sample | Type |
|---|---|
| [bail-petition.md](samples/bail-petition.md) | Post-arrest bail petition |
| [criminal-appeal.md](samples/criminal-appeal.md) | Criminal appeal against conviction |
| [civil-suit-recovery.md](samples/civil-suit-recovery.md) | Civil suit for recovery, with verification |
| [legal-notice.md](samples/legal-notice.md) | Legal notice |
| [affidavit.md](samples/affidavit.md) | Affidavit, with verification |
| [case-summary.md](samples/case-summary.md) | Case summary |

## Not in scope now

- Tables (lawyers rarely use them)
- Draft inside a code fence (` ``` `): decision needed
- Nested lists from text already formatted in Word
