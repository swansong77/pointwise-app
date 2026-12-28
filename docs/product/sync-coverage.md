# Sync coverage

Sync reads a balance, status, credit or offer from a program's website on a schedule. It is a **preview**.

## Where it stands

| | Recipes | Confirmed with a real account |
|---|---|---|
| Loyalty programs (LoyaltySync) | 71 | 1: Hilton Honors, balance and status |
| Card issuers (BenefitSync) | 39 | 0 |

A recipe is a set of instructions for one program: where to sign in, and where the numbers are. We could check most sign-in pages without an account. What comes after signing in is our best guess until someone who has the account tries it.

**You don't need sync to use PointWise.** Statements, emails, spreadsheets and the browser extension all bring data in without it.

## What won't work

- **Chase** is off. Its terms forbid automated access.
- **American Express** refuses sign-ins from automated browsers. Use the browser extension in your normal browser.
- **World of Hyatt** limits automated visits. Expect it to stop and wait.
- **Programs with a CAPTCHA or a code by text** need you there to complete it.

PointWise never tries to get around a site's protection. If a site refuses, sync stops and tells you.

## Where it runs

Most programs run in a browser window on your own computer, through **PointWise Sync**, because many sites block servers. A few can run on the server. Setup: [recipes and PointWise Sync](../architecture/sync-recipes-and-runner.md).

## Try your own program

```bash
bash sync.sh setup             # choose programs and pair this computer
bash sync.sh test HH_HONORS    # try one and see what it reads
bash sync.sh teach UA_MILEAGEPLUS   # point at the values it couldn't find
```

If a recipe works for you, or you had to fix it, please [contribute it](../../CONTRIBUTING.md). Share the recipe, never the page.

## Program by program

[Detailed results](sync-coverage-detail.md) list every program, with what was found on its sign-in page and when.
