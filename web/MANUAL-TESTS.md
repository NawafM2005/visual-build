# Manual-only tests

These are the test cases from `tests/` that the automated suite **does not** exercise. They're either:

- Things a person has to do on a real device or with a real eyeball
- Things that need external state we can't toggle from the suite (Gemini outages, Google throttling, env reloads, real billing webhooks)
- Things that need fixtures we deferred for complexity (multi-tab broadcast, popup blockers, expired-URL re-signing)

Each row is one `test.skip(...)` from the suite. Look up its spec file + line for full context; run it by hand and check it off against `TESTING.md`. The "automated" siblings of these tests still run via `npm run test:e2e` / `npm run test:api` — these are the *uncovered remainder*.

If you implement one, replace the `test.skip(...)` with a real `test(...)` body and re-run `node scripts/extract-manual-tests.mjs` to update this file.

---

## Playwright e2e — manual entries

236 entries across 18 files.

### `tests/e2e/a11y.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **A11Y-001/002** | A11Y-001/002 contrast | manual or axe-core integration |
| **A11Y-003** | A11Y-003 keyboard Tab reaches every interactive element | manual |
| **A11Y-004** | A11Y-004 visible focus ring on every focusable | visual / axe-core |
| **A11Y-007** | A11Y-007 cleanup modal focus trap | needs modal open |
| **A11Y-008** | A11Y-008 trash icon-only buttons have aria-label | check via DOM scan |
| **A11Y-010/011** | A11Y-010/011 VoiceOver reading order | manual |
| **A11Y-012** | A11Y-012 skip-to-content | document decision |

### `tests/e2e/address.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **ADDR-006** | ADDR-006 abort-on-keystroke prevents stale predictions | race condition, manual easier |
| **ADDR-007** | ADDR-007 Slow 3G out-of-order updates | manual easier |
| **ADDR-016/013** | ADDR-016/013 click suggestion / Enter on highlighted auto-fetches Street View | depends on real Maps + Street View quota |
| **ADDR-020** | ADDR-020 selectedPlaceId clears after editing | covered indirectly by ADDR-016 network body |
| **ADDR-021** | ADDR-021 session token rotates after pick | needs DevTools / capture network body |
| **ADDR-022** | ADDR-022 disabled Places API quiet failure | needs key toggle |
| **SV-001..017** | SV-001..017 require real Street View quota + real cleanup pipeline | (see spec for context) |

### `tests/e2e/admin.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **ADM-002..008** | ADM-002..008 create/edit/cap admin flows | depends on exact admin UI |
| **ADM-009** | ADM-009 service-role key not in client | covered by SEC + dashboard spec |
| **ADM-010** | ADM-010 admin | (see spec for context) |

### `tests/e2e/auth.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **AUTH-008** | AUTH-008 email with whitespace is trimmed (or rejected with clear msg) | TODO |
| **AUTH-014** | AUTH-014 sign-out in one tab → other tab redirects on next action | manual |
| **AUTH-015** | AUTH-015 sign in as A then B in same browser → B wins | manual |
| **MID-012** | MID-012 /s/<revoked> → 404 | needs a known revoked share id |
| **MID-013** | MID-013 redirect-back-after-login preserves intended URL | TODO |

### `tests/e2e/cleanup.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **CLEAN-002** | CLEAN-002 click → intro modal with usage notice + Start/Cancel | (see spec for context) |
| **CLEAN-003** | CLEAN-003 cancel from intro → modal closes, no usage burn | (see spec for context) |
| **CLEAN-004** | CLEAN-004 start → spinner + elapsed + progress bar | needs live Gemini |
| **CLEAN-005** | CLEAN-005 preview phase shows Before vs Cleaned panes | needs live Gemini |
| **CLEAN-006** | CLEAN-006 Keep original closes modal, original unchanged, usage IS counted | needs live Gemini |
| **CLEAN-007** | CLEAN-007 Replace original → cleaned image written, usage counted | needs live Gemini |
| **CLEAN-008** | CLEAN-008 Escape during running does NOT close | needs live Gemini |
| **CLEAN-009** | CLEAN-009 Escape during preview closes modal | needs live Gemini |
| **CLEAN-010** | CLEAN-010 click backdrop during running does NOT close | needs live Gemini |
| **CLEAN-011** | CLEAN-011 network drop mid-cleanup → friendly error | needs live Gemini |
| **CLEAN-012** | CLEAN-012 503 → friendly model-busy error | (see spec for context) |
| **CLEAN-013** | CLEAN-013 504 timeout → friendly took-too-long error | (see spec for context) |
| **CLEAN-014** | CLEAN-014 two cleanup clicks in quick succession → second blocked | (see spec for context) |
| **CLEAN-015** | CLEAN-015 refresh during cleanup aborts and is safe to retry | (see spec for context) |

### `tests/e2e/configurator.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **CFG-002** | CFG-002 tab click switches options grid | depends on having a project loaded |
| **CFG-003** | CFG-003 each category has 5 built-in options | visual / data-driven |
| **CFG-005** | CFG-005 selected option visible indicator | depends on a project loaded |
| **CFG-006** | CFG-006 Generate disabled when no option selected | depends on project loaded |
| **CFG-007** | CFG-007 hidden category disappears | needs VIS toggle flow |
| **CFG-008** | CFG-008 hidden option disappears | needs VIS toggle flow |
| **CFG-009** | CFG-009 hiding last option in a category → category hides | needs VIS toggle flow |
| **CFG-010** | CFG-010 all 5 categories visible for Business B | needs second user + same business setup |
| **CFG-011** | CFG-011 switching category clears previous option selection | depends on project loaded |
| **CFG-012** | CFG-012 configurator state when no photo loaded | document behavior |
| **CFG-013** | CFG-013 mobile tap switches tab | covered in mobile spec |
| **CFG-014** | CFG-014 option grid handles narrow mobile without horizontal page scroll | covered in mobile spec |
| **CFG-015** | CFG-015 option tooltip on small thumbnails | visual |
| **CFG-016** | CFG-016 keyboard nav through options | TODO |
| **CFG-017** | CFG-017 two users in same business see same hidden state | needs two-user setup in same business |
| **CFG-018** | CFG-018 visibility flip-flop final state correct | covered indirectly by VIS-012 |
| **VIS-002..009** | VIS-002..009 | interactive visibility flows depend on toggle UI specifics |
| **VIS-013** | VIS-013 admin operator-level override | document |
| **VIS-014** | VIS-014 fully hidden custom category still listed | needs custom category created |
| **VIS-015** | VIS-015 mobile cards stack, tap targets ≥ 44px | covered in mobile spec |

### `tests/e2e/custom-prompt.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **PROMPT-001** | PROMPT-001 Custom prompt option in every category | visual + data-driven |
| **PROMPT-002** | PROMPT-002 selecting opens textarea | needs project loaded |
| **PROMPT-003** | PROMPT-003 empty prompt disables Generate | needs UI inspection |
| **PROMPT-004** | PROMPT-004 5-char prompt behavior | document min length rule |
| **PROMPT-005** | PROMPT-005 5000-char prompt → truncated or rejected | needs UI inspection |
| **PROMPT-006** | PROMPT-006 prompt with newlines/emoji preserved | needs Gemini call inspection |
| **PROMPT-007** | PROMPT-007 injection attempt doesn | (see spec for context) |
| **PROMPT-008** | PROMPT-008 optional reference image | needs project loaded + Gemini |
| **PROMPT-009** | PROMPT-009 prompt persists in history | needs generation row inspection |
| **PROMPT-010** | PROMPT-010 custom prompt on custom category | needs custom category fixture |
| **PROMPT-011** | PROMPT-011 custom prompt counts 1 against cap | covered by usage spec |
| **PROMPT-012** | PROMPT-012 safety-triggered prompt returns friendly error | needs live Gemini policy hit |
| **PROMPT-013** | PROMPT-013 driveway grass/border preserved | visual regression |
| **PROMPT-014** | PROMPT-014 neighbor houses untouched | visual regression |

### `tests/e2e/customs.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **COPT-002** | COPT-002 create custom option with name + ref image | needs upload flow + Supabase |
| **COPT-003** | COPT-003 custom option visually matches built-in card style | visual |
| **COPT-004** | COPT-004 reference image stored in private bucket | covered in storage spec |
| **COPT-005** | COPT-005 Business B doesn | (see spec for context) |
| **COPT-006** | COPT-006 generate with custom option uses its reference image | needs Gemini + history |
| **COPT-007** | COPT-007 soft-delete custom option | needs delete UI + history check |
| **COPT-008** | COPT-008 hard-delete blocked or admin-only | needs admin tooling check |
| **COPT-009** | COPT-009 edit name | needs edit UI |
| **COPT-010** | COPT-010 replace reference image | needs upload + history check |
| **COPT-011** | COPT-011 >20MB ref rejected | TODO add fixture |
| **COPT-012** | COPT-012 non-image rejected | covered indirectly by upload spec |
| **COPT-013** | COPT-013 special chars in name render safely | needs XSS-style fixture |
| **COPT-014** | COPT-014 empty name blocked | needs form validation check |
| **COPT-015** | COPT-015 duplicate name behavior | document rule |
| **COPT-016** | COPT-016 50 custom options performance | load test |
| **CCAT-002** | CCAT-002 create custom category and see tab | needs full create flow |
| **CCAT-003** | CCAT-003 category requires ≥1 option to show | document rule |
| **CCAT-004** | CCAT-004 options behave like built-ins | covered indirectly |
| **CCAT-005** | CCAT-005 prompt builder uses target/preserve hints | needs Gemini + log check |
| **CCAT-006** | CCAT-006 Business B doesn | (see spec for context) |
| **CCAT-007** | CCAT-007 emoji/special-char name renders safely | (see spec for context) |
| **CCAT-008** | CCAT-008 duplicate of built-in name behavior | document rule |
| **CCAT-009** | CCAT-009 soft-delete | needs delete UI |
| **CCAT-010** | CCAT-010 per-employee visibility | same as built-ins or n/a |
| **CCAT-011** | CCAT-011 edit hints | needs edit UI + history check |
| **CCAT-012** | CCAT-012 empty target blocked | needs validation check |
| **CCAT-013** | CCAT-013 20 custom categories tabs overflow gracefully | load test |
| **CCAT-016** | CCAT-016 generation writes correct custom_category_id | needs DB inspection |
| **CCAT-017** | CCAT-017 share page resolves custom category label | covered in share.spec |
| **CCAT-018** | CCAT-018 missing icon falls back | visual |

### `tests/e2e/dashboard.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **DASH-003** | DASH-003 refresh on a viewed generation preserves selection | TODO behavior decision |
| **DASH-005** | DASH-005 project list trash on hover (desktop) / always (mobile) | visual, see mobile spec |
| **DASH-008** | DASH-008 signed Supabase URL renders correctly | visual |
| **DASH-009** | DASH-009 expired signed URL is re-signed | manual / requires expiry control |
| **PROJ-001** | PROJ-001 upload creates new project + updates list without reload | depends on UP file fixture |
| **PROJ-002** | PROJ-002 address flow creates project | covered in address.spec |
| **PROJ-004** | PROJ-004 delete project shows confirmation then removes | depends on test data |
| **PROJ-005** | PROJ-005 delete current project returns to empty state | depends on test data |
| **PROJ-006** | PROJ-006 deleting project with active share → share 404s | depends on test data |
| **PROJ-007** | PROJ-007 cancel delete prompt does nothing | depends on test data |
| **PROJ-008** | PROJ-008 rename propagates everywhere | depends on rename UI presence |
| **PROJ-009** | PROJ-009 empty project name blocked | depends on rename UI presence |
| **PROJ-011** | PROJ-011 two-user concurrent edit (last write wins) | needs two browsers |
| **PROJ-012** | PROJ-012 project list rolls up across employees in same business | needs two users in same business |

### `tests/e2e/download.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **PDF-001** | PDF-001 desktop download saves <project>-before-after.pdf | needs project + gen |
| **PDF-002** | PDF-002 PDF opens cleanly in Preview/Acrobat | manual |
| **PDF-003** | PDF-003 PDF is A4 landscape (842x595) | automatable via pdf-lib re-parse |
| **PDF-004** | PDF-004 header shows logo + VisualBuild + tagline + business name | visual |
| **PDF-005** | PDF-005 business name with apostrophes renders | visual |
| **PDF-006** | PDF-006 empty business name fallback | needs fixture |
| **PDF-007** | PDF-007 title block project name + category·option + date | visual |
| **PDF-008** | PDF-008 Before/After images fit entirely (no cropping) | visual |
| **PDF-009** | PDF-009 brand-blue accent strip | visual |
| **PDF-010** | PDF-010 disclaimer +  | (see spec for context) |
| **PDF-011** | PDF-011 mobile PDF opens via eager window.open | covered in mobile spec |
| **PDF-012** | PDF-012 mobile save to Files | manual, real device |
| **PDF-013** | PDF-013 popup-blocker fallback | manual / Brave specific |
| **PDF-014** | PDF-014 huge source images don | (see spec for context) |
| **PDF-015** | PDF-015 PNG + JPG sources both embed | automatable via pdf-lib re-parse |
| **IMG-001** | IMG-001 desktop downloads <project>-<option>.jpg | needs project + gen |
| **IMG-002** | IMG-002 downloaded file matches on-screen | needs file diff |
| **IMG-003** | IMG-003 filename safe across OSes | automatable via filename inspection |
| **IMG-004** | IMG-004 mobile iOS: synchronous window.open opens new tab | real device |
| **IMG-005** | IMG-005 mobile long-press → save | real device |
| **IMG-006** | IMG-006 mobile Android share sheet or new tab | real device |
| **IMG-007** | IMG-007 mobile rapid double-tap → one tab | real device |
| **IMG-008** | IMG-008 slow network: download still triggers | manual |
| **IMG-009** | IMG-009 freshly-generated signed URL works | needs gen flow |
| **IMG-010** | IMG-010 expired signed URL re-signs | needs expiry control |
| **IMG-011** | IMG-011 Web Share API path on supporting browser | manual |
| **IMG-012** | IMG-012 user cancels share sheet → no error | manual |

### `tests/e2e/generation.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **GEN-001** | GEN-001 happy path: photo + category + option → result | needs project + Gemini |
| **GEN-002** | GEN-002 completes 15-40s, elapsed timer visible | needs project + Gemini |
| **GEN-003** | GEN-003 progress bar fills ~95% | visual |
| **GEN-004** | GEN-004 successful gen increments monthly_usage atomically | covered by usage spec |
| **GEN-005** | GEN-005 writes generations row | covered by API spec |
| **GEN-006** | GEN-006 file lands in generations/<projectId>/<id>.jpg | covered by storage spec |
| **GEN-007** | GEN-007 generated image preserves aspect ratio | visual / metadata |
| **GEN-008** | GEN-008 plausible visual edit | subjective |
| **GEN-009** | GEN-009 503/UNAVAILABLE → friendly model-busy msg | needs Gemini outage simulation |
| **GEN-010** | GEN-010 >110s timeout → MODEL_TIMEOUT | needs slow-network or fake-model harness |
| **GEN-011** | GEN-011 client cancel mid-flight → 499, no DB row | needs DB inspection |
| **GEN-012** | GEN-012 text-only Gemini response → 502 | needs fake-model harness |
| **GEN-013** | GEN-013 corrupted image response | needs fake-model harness |
| **GEN-014** | GEN-014 safety block → friendly msg | needs Gemini policy hit |
| **GEN-015** | GEN-015 over cap → 429 + banner | covered by usage spec |
| **GEN-016** | GEN-016 second gen while first in flight | document expected behavior |
| **GEN-017** | GEN-017 generate then delete project | document expected behavior |
| **GEN-018** | GEN-018 generate with custom option | needs custom option fixture |
| **GEN-019** | GEN-019 generate with custom prompt | needs prompt UI |
| **GEN-020** | GEN-020 generate with custom prompt + ref image | needs both |
| **GEN-021** | GEN-021 generate on custom category | needs custom category fixture |
| **GEN-022** | GEN-022 driveway preserves grass/border/inlays | visual regression |
| **GEN-023** | GEN-023 roof leaves walls/driveway/neighbors alone | visual regression |
| **GEN-024** | GEN-024 front door leaves frame paint alone | visual regression |
| **GEN-025** | GEN-025 garage door leaves neighbor siding alone | visual regression |
| **GEN-026** | GEN-026 windows leave siding texture alone | visual regression |
| **GEN-027** | GEN-027 generate on cleaned street view yields acceptable quality | subjective |
| **GEN-028** | GEN-028 missing GEMINI_API_KEY → 500, no key leak | covered by API spec |
| **GEN-029** | GEN-029 GEMINI_IMAGE_MODEL env override respected | needs env toggle |
| **GEN-030** | GEN-030 model name with whitespace is trimmed | covered by gemini.ts test |
| **HIST-001** | HIST-001 project page shows generation timeline | needs project with multiple gens |
| **HIST-002** | HIST-002 clicking a past gen loads its before/after | needs fixture |
| **HIST-003** | HIST-003 Cleanup button hides when viewing past gen | needs fixture |
| **HIST-004** | HIST-004 past gen shows category/option/timestamp | needs fixture |
| **HIST-005** | HIST-005 generation under soft-deleted option still renders | needs delete + history |
| **HIST-006** | HIST-006 generation under deleted category still renders | needs delete + history |
| **HIST-007** | HIST-007 delete generation removes file + revokes share | needs UI + API |
| **HIST-008** | HIST-008 large history paginates/virtualizes | load test |
| **HIST-009** | HIST-009 cross-project generationId is rejected | covered by API spec |
| **HIST-010** | HIST-010 refresh on viewed past gen preserves view | needs fixture + DASH-003 decision |

### `tests/e2e/marketing.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **MKT-004** | MKT-004 demo fullscreen overlay opens/closes | visual |
| **MKT-018** | MKT-018 mobile dialer launches | manual on real device |
| **MKT-021** | MKT-021 footer phone link matches CONTACT.phoneHref | needs config inspection |
| **MKT-023** | MKT-023 mobile hamburger menu | covered in mobile spec |
| **MKT-024** | MKT-024 marketing logged-in nav shows Open Dashboard | manual login state |
| **MKT-025** | MKT-025 marketing logged-out | covered by other tests |

### `tests/e2e/mobile.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **MOB-004..017** | MOB-004..017 | cleanup overlay, downloads, hover-affordances etc. — covered by specific specs above |
| **MOB-013/14/15/17/18/19/20** | MOB-013/14/15/17/18/19/20 | real device behaviors; see TESTING.md cannot-automate section |

### `tests/e2e/perf.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **PERF-001/002** | PERF-001/002 LCP < 2.5s on Slow 4G | needs throttling + lighthouse |
| **PERF-005** | PERF-005 bundle size threshold | needs build artifact inspection |
| **PERF-006** | PERF-006 generation overlay doesn | (see spec for context) |
| **PERF-007** | PERF-007 50-project list scroll jank | needs fixture |
| **PERF-008** | PERF-008 wasted autocomplete calls | covered by ADDR spec |
| **PERF-009** | PERF-009 initial dashboard SQL ≤5 | covered by API/DB inspection |
| **PERF-010** | PERF-010 share page no N+1 | covered by API/DB inspection |

### `tests/e2e/security.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **SEC-015** | SEC-015 open-redirect after login is blocked | needs ?next= query support |
| **SEC-006/009/010/011/012/017/018** | SEC-006/009/010/011/012/017/018 | covered by API spec or manual (logs, image upload pipeline, cookie inspection) |

### `tests/e2e/share.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **SHARE-001** | SHARE-001 Share button visible on a viewed generation | needs project with gen |
| **SHARE-002** | SHARE-002 first click creates row + shows Copy/Delete | needs DB inspection |
| **SHARE-003** | SHARE-003 Copy link writes to clipboard | needs clipboard read perms |
| **SHARE-004** | SHARE-004 subsequent clicks reuse same row | needs DB inspection |
| **SHARE-006/007/008** | SHARE-006/007/008 revoke confirmation flow | needs fixture share + UI |
| **SHARE-009** | SHARE-009 share two gens in one project | needs fixture |
| **SHARE-010** | SHARE-010 delete project revokes share | needs delete flow |
| **SHARE-012** | SHARE-012 view_count increments | DB inspection |
| **SHARE-013** | SHARE-013 share id not guessable | covered by SEC-016 |
| **SHARE-014** | SHARE-014 mobile share-action row: Copy dominant, Delete compact | covered in mobile spec |
| **SHARE-015** | SHARE-015 mobile Copy link → clipboard toast | needs clipboard perms |
| **SHARE-019** | SHARE-019 admin __admin__ business name handling | covered in public-share-page tests below |
| **SHARE-020** | SHARE-020 OG image preview in iMessage/Slack | external; manual |
| **PUB-002** | PUB-002 business name renders properly | needs fixture |
| **PUB-003** | PUB-003  | (see spec for context) |
| **PUB-005** | PUB-005  | (see spec for context) |
| **PUB-011..013** | PUB-011..013 slider drag interaction | needs share with both before/after images + drag scripting |
| **PUB-014** | PUB-014 revoked share returns 404 | needs fixture |
| **PUB-015** | PUB-015 emoji/non-ASCII business name | needs fixture |

### `tests/e2e/upload.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **UP-003** | UP-003 PNG accepted | TODO add tiny PNG fixture |
| **UP-004** | UP-004 HEIC behavior | needs HEIC fixture + decision on accept/reject |
| **UP-005** | UP-005 WebP behavior | TODO |
| **UP-006** | UP-006 25MB JPG behavior | TODO add large fixture |
| **UP-007** | UP-007 60MB JPG rejected with size error | TODO add huge fixture |
| **UP-011** | UP-011 folder drop → reject or first-only | manual / drag-and-drop hard to script |
| **UP-012** | UP-012 multiple files → single | manual / drag-and-drop hard to script |
| **UP-013** | UP-013 1x1 px PNG behavior | TODO add fixture |
| **UP-014** | UP-014 portrait-orientation photo renders without stretch | visual |
| **UP-015** | UP-015 iPhone EXIF orientation 6 rotation handled | TODO add fixture |
| **UP-016** | UP-016 second upload while first in flight | TODO |
| **UP-017** | UP-017 cancel mid-upload (close tab) → no orphan row | needs DB inspection |
| **UP-018** | UP-018 successful upload increments monthly_usage | covered in usage spec |

### `tests/e2e/usage.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **USE-003** | USE-003 usage rolls up across employees | needs two users in same business |
| **USE-004** | USE-004 new gen increments count | covered by generation spec / DB inspection |
| **USE-005** | USE-005 hitting cap → 429 + banner | needs cap-bumping DB tweak |
| **USE-006** | USE-006 resets at midnight on 1st | needs date freeze / DB tweak |
| **USE-007** | USE-007 failed gens don | (see spec for context) |
| **USE-008** | USE-008 cancelled gens don | (see spec for context) |


## Vitest API — manual entries

22 entries across 7 files.

### `tests/api/generate.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **API-001** | API-001 happy path generation | needs real Gemini + fixture project |
| **API-004** | API-004 over cap → 429 | needs cap-bumping DB tweak |
| **GEN-028** | GEN-028 missing GEMINI_API_KEY → 500, no key in body | needs env toggle |

### `tests/api/places.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **ADDR-029** | ADDR-029 OVER_QUERY_LIMIT → 429 | needs Google to actually throttle |
| **ADDR-030** | ADDR-030 maps.googleapis.com unreachable → 502 | needs DNS-level block |
| **ADDR-031** | ADDR-031 missing GOOGLE_MAPS_API_KEY → 500 | needs env toggle |

### `tests/api/preprocess.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **API-007** | API-007 auto happy path | needs upload-image-as-form fixture + Gemini |
| **API-008** | API-008 replace by projectId | needs fixture project |
| **API-009** | API-009 both image and projectId behavior | document rule |
| **API-010** | API-010 preview returns dataUrl + beforeUrl, no DB writes | needs DB inspection |
| **API-011** | API-011 preview increments usage | needs DB inspection |
| **API-012** | API-012 commit accepts preview | (see spec for context) |
| **API-013** | API-013 commit does NOT double-charge usage | needs DB inspection |

### `tests/api/rls.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **TEN-010** | TEN-010 anon CAN select public-share rows by id | depends on schema (view or rls) |

### `tests/api/storage.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **STO-004** | STO-004 anon cannot download | covered by RLS + bucket policy |
| **STO-005** | STO-005 cross-business signed URL blocked | needs cross-user fixture |
| **STO-006** | STO-006 signed URLs expire ≤ 1 hr | needs URL inspection |
| **STO-007** | STO-007 deleting a generation also deletes its storage object | needs end-to-end fixture |
| **STO-008** | STO-008 soft-deleted custom option keeps its storage file | needs end-to-end fixture |

### `tests/api/street-view.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **SV-002** | SV-002 address with no street view coverage → 404 | (see spec for context) |
| **SV-003** | SV-003 invalid place_id → 404 / clear error | (see spec for context) |

### `tests/api/visibility.spec.ts`

| ID | Title | Reason it's manual |
|---|---|---|
| **VIS-011** | VIS-011 cross-business POST blocked | protected by RLS on toggle write |


---

## How this file is generated

Auto-generated by `scripts/extract-manual-tests.mjs`. Do not edit by hand — your changes will be overwritten on next regenerate.
