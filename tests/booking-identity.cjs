const assert = require('node:assert/strict');

(async () => {
  const { lookupIdentity } = await import('../booking-service/google.js');
  const original = global.fetch;
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        users: [
          {
            localId: 'owner',
            email: 'deniska7best@gmail.com',
            emailVerified: true,
          },
        ],
      }),
    );
  const token = (sub, provider) =>
    [
      'header',
      Buffer.from(JSON.stringify({ sub, firebase: { sign_in_provider: provider } })).toString(
        'base64url',
      ),
      'signature',
    ].join('.');
  try {
    const env = { FIREBASE_WEB_API_KEY: 'test-key' };
    assert.deepEqual(await lookupIdentity(token('owner', 'google.com'), env), {
      uid: 'owner',
      google: true,
      owner: true,
    });
    assert.equal((await lookupIdentity(token('owner', 'password'), env)).google, false);
    assert.equal((await lookupIdentity(token('owner', 'password'), env)).owner, false);
    assert.equal((await lookupIdentity(token('other', 'google.com'), env)).owner, false);
  } finally {
    global.fetch = original;
  }
  console.log('PASS: owner review requires a verified matching Google sign-in');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
