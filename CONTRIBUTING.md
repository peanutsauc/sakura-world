# Contributing

Requirements: Node.js 20 or newer; a modern WebGL browser. No API key or GPU is needed for the default tests.

```sh
npm run check
npm test
```

Use a feature branch and describe the changed behavior, how you tested it, and any limits in your pull request. For visual changes, include a screenshot with host URLs, keys and personal data removed.

Keep the lightweight five-character default. Model-assigned NPCs must only execute model actions; failures must not silently trigger preset movement. Player ownership, collision and final movement remain server-authoritative.

Never commit credentials, runtime JSON, model weights, logs or third-party executables. Add license and attribution details for every new third-party asset. Keep paid or redistribution-restricted assets out of the repository.

`npm run test:local` is opt-in and requires an independently running local model. Never put a paid provider key into CI for these tests.
