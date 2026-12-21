# 06: The agency version

One contract to each signer on a list, without ever sending twice. The guide: Part 6 of the series.

## The prompt

```text
Add a batch send per customer: parse "First Last, email" lines and validate all of them first,
store one row per signer, claim each row with a conditional update, send with create-and-send
(maxRetries 0, retry only on 429), and sort errors into "failed" (refused, retry allowed) and
"unknown" (may be sent, never retried). Refuse templates without a signature field. Show the
cost as envelopes x €0.049, and refresh statuses with GET /signing-requests/status.
```

## Check when Claude Code is done

- A bad line stops the batch before anything is saved.
- "Retry failed" never touches rows in `unknown` or `sending`.
- A template without a signature field is refused before the first send.
