# 03: Send a contract and sign it in your app

create-and-send and an embedded signing page. The guide: Part 3 of the series.

## The prompt

```text
Using the Firma.dev docs, add a server action that sends a contract with create-and-send
(send_signing_email false, maxRetries 0), saves it in a Supabase contracts table, and
redirects to a page that embeds the signing iframe and listens for signing.completed with
an origin check. Map the GET status flags to a single status word.
```

## Check when Claude Code is done

- A test send opens the signing page in your app, and no email goes out.
- After you sign, the contract row shows one status word, never "[object Object]".
- The message listener ignores any origin other than `https://app.firma.dev`.
