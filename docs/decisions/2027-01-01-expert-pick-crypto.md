# Expert Pick draws from the CSPRNG too (2027-01-01, #88)

Quick Pick moved to `expo-crypto` `getRandomValues` with rejection sampling in #66, but
Expert Pick kept `Math.random` as the default for its two generators, so the paid
feature was the weaker of the two.

Both signatures now take an integer source, `RandomInt = (maxExclusive: number) =>
number`, defaulting to `secureRandomInt` from `quickPick.ts`. The contract changed
rather than keeping a `() => number` fraction: `Math.floor(random() * n)` on a float
carries a small modulo bias for a bound that does not divide 2^32, and the helper that
already does rejection sampling was sitting one import away.

Weighted selection still needs a fraction, so the engine derives one from the same
source (`randomInt(2^32) / 2^32`) rather than taking a second injectable. One source per
call, and the seeded specs keep working by exposing their LCG as an integer source
instead of a fraction.

Consequence for tests: anything that renders the generator now reaches `expo-crypto`,
so the specs that stubbed that module with only `randomUUID` needed `getRandomValues`
as well. A stub returning zeros would make every generated set identical and quietly
defeat the distinctness checks, so the stubs delegate to the platform's crypto.
