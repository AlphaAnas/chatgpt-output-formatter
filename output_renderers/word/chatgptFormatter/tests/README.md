# Formatter tests

The tests check the same steps the add-in uses: AI text → blocks → the HTML inserted into Word.
For the list of cases and their status, see [TESTS_COVERAGE.md](TESTS_COVERAGE.md).

## Folders

| Path | Contents |
|---|---|
| `cases/` | 20 short inputs, one for each case |
| `samples/` | 6 full legal documents, as ChatGPT writes them |
| `cases.test.ts` | Automated tests for the 20 cases |
| `samples.test.ts` | Automated rules for the full documents |
| `helpers.ts` | Shared test code |
| `output/` | Made by a test run. Not in git |

## Run the automated tests

From `output_renderers/word/chatgptFormatter`, on any OS:

```bash
./run-tests.sh           # run once, save the report
./run-tests.sh --watch   # run again after each file change
```

Or with npm: `npm test`, `npm run test:watch`, `npm run test:report`.
On Windows, run the script in Git Bash or WSL, or use the npm commands.

### Check that the tests ran

After `./run-tests.sh`:

- The terminal shows ✓ (pass) or × (fail) for each test, then a summary line.
- `tests/output/test-report.xml` has the result of each test, with the date and time.
- `tests/output/<sample>.html` shows the formatted output of each sample. Open it in a browser.

## Test by hand in Word

1. Start the add-in (`npm start`).
2. Open a file from `cases/` or `samples/`. Copy all of its text.
3. Paste it into an empty Word document.
4. Click **Format** in the add-in.
5. Compare the result with the "Expected output" column in [TESTS_COVERAGE.md](TESTS_COVERAGE.md).
