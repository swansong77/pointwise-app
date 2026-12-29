-- Offers the extension added, and the bank's page confirmed, were taken back when the same page was read again before it had
-- refreshed its list. They count as added again when they have left the bank's open list since. One that the bank still
-- lists as open is left alone: it can be added again.
UPDATE "UserOffer" uo SET "activationStatus" = 'ACTIVATED', "activationVerifiedBy" = 'EXTENSION', "activatedAt" = a."at"
FROM "OfferSnapshotItem" x
JOIN (SELECT "itemId", MAX("createdAt") AS "at" FROM "EnrollmentAttempt" WHERE "result" = 'SUCCESS' GROUP BY "itemId") a ON a."itemId" = x."id"
WHERE uo."id" = x."userOfferId" AND uo."activationStatus" = 'PENDING'
  AND x."status" = 'REMOVED' AND x."decision" = 'FAILED' AND x."decisionReason" = 'The bank''s page still shows it as not added.';

UPDATE "OfferSnapshotItem" x SET "status" = 'ENROLLED', "decision" = 'ENROLLED', "decisionReason" = 'Added from your browser.', "enrolledAt" = a."at", "removedAt" = NULL
FROM (SELECT "itemId", MAX("createdAt") AS "at" FROM "EnrollmentAttempt" WHERE "result" = 'SUCCESS' GROUP BY "itemId") a
WHERE a."itemId" = x."id" AND x."status" = 'REMOVED' AND x."decision" = 'FAILED' AND x."decisionReason" = 'The bank''s page still shows it as not added.';
