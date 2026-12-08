import { readFileSync } from 'node:fs';
import assert from 'node:assert';

/**
 * Structural verification of GigCampus Firestore security rules against
 * the Dirty Dozen attack vectors documented in security_spec.md.
 */
const rules = readFileSync('firestore.rules', 'utf8');

const assertions: Array<[string, RegExp]> = [
  ['Global deny catch-all present', /match \/\{document=\*\*\} \{\s*allow read, write: if false;/],
  ['Verified user check enforced', /request\.auth\.token\.email_verified == true/],
  ['Admin lookup enforced', /exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)/],
  ['Path ID regex guard present', /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/],
  ['Review gated on completed order', /data\.status == 'completed'/],
  ['Order payment requires verification token', /paymentVerificationToken is string/],
  ['Temporal integrity checks request.time', /incoming\(\)\.createdAt == request\.time/],
  ['PII isolated in users_private', /match \/users_private\/\{userId\}/],
  [
    'Message listing is scoped by parent conversation participants',
    /match \/messages\/\{msgId\} \{[\s\S]*?allow list: if isSignedIn\(\) &&\s*exists\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(convId\)\) &&\s*\([\s\S]*?get\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(convId\)\)\.data\.participantA == request\.auth\.uid \|\|\s*get\(\/databases\/\$\(database\)\/documents\/conversations\/\$\(convId\)\)\.data\.participantB == request\.auth\.uid/,
  ],
];

for (const [label, pattern] of assertions) {
  assert.match(rules, pattern, `Security invariant failed: ${label}`);
}

console.log(`All ${assertions.length} Firestore security rule invariants verified.`);
