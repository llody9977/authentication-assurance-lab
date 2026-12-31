# Security policy

The maintained version is the current `main` branch and its GitHub Pages deployment. For preview findings, include the branch or revision you tested.

## Scope and data handling

Digital Identity Lab evaluates fictional proofing, sign-in and federation scenarios in the browser. The preview server only serves static assets. The lab has no real user accounts, authentication service or protected resources. Its decisions have no authority outside the exercise.

- Use only the supplied synthetic examples. Never enter or attach identity documents, biometrics, passwords, one-time codes, live tokens, private keys or client secrets.
- The walkthrough creates fresh, in-memory Web Crypto keys and transaction state for each run. Its replay scenario simulates a previous receipt within that run. The page displays selected sample values and withholds authorization codes, verifier secrets and private key material.
- The simulated provider and portal share a browser. Anyone controlling the page can change the result. Keep real provider integrations, tokens and server-side enforcement outside this static site.

## Reporting a vulnerability

Use [private vulnerability reporting](https://github.com/llody9977/authentication-assurance-lab/security/advisories/new) to describe a security problem, its impact and the shortest steps to reproduce it. If private reporting is unavailable, open a public issue asking the maintainer for a private reporting channel. Keep all sensitive details out of public issues and pull requests.

Report unexpected credential prompts, script execution, transmission of scenario data or unauthorised changes to published assets privately. Include the page, scenario, browser and observed behaviour. Remove sensitive values from screenshots and logs.

For an ordinary classification or wording error, open a [public issue](https://github.com/llody9977/authentication-assurance-lab/issues) with the selected options, expected result and relevant section of the standard. Use a fictional example.
