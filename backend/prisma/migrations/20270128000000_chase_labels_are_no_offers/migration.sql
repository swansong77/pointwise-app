-- Chase: an offer's own page and a few labels were read as stores ("Offer details", "New offers loaded", "Pay with Freedom
-- (...1234)"). They are no offers. The real offers behind them stay as they are; their own pages now record them as added.
UPDATE "UserOffer" uo SET "status" = 'EXPIRED', "activationStatus" = 'NOT_REQUIRED'
FROM "OfferSnapshotItem" x
JOIN "OfferAccount" a ON a."id" = x."accountId"
JOIN "Issuer" i ON i."id" = a."issuerId"
WHERE uo."id" = x."userOfferId" AND i."name" = 'Chase'
  AND x."merchantText" ~* '^(offer details|new offers loaded|on a subscription purchase|more categories|see more offers|see all offers|back to top|pay with .*\([^0-9]*[0-9]{4,5}\))$';

UPDATE "OfferSnapshotItem" x SET "status" = 'REMOVED', "removedAt" = COALESCE(x."removedAt", NOW()), "enrolledAt" = NULL, "userOfferId" = NULL, "decision" = 'IGNORED', "decisionReason" = 'Not an offer: a label on the bank''s page.'
FROM "OfferAccount" a
JOIN "Issuer" i ON i."id" = a."issuerId"
WHERE a."id" = x."accountId" AND i."name" = 'Chase'
  AND x."merchantText" ~* '^(offer details|new offers loaded|on a subscription purchase|more categories|see more offers|see all offers|back to top|pay with .*\([^0-9]*[0-9]{4,5}\))$';
