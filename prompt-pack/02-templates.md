# 02: Templates and the embedded editor

Your users upload a contract and place the fields themselves. The guide: Part 2 of the series.

## The prompt

```text
Using the Firma.dev docs, add a server action that uploads a PDF or DOCX as a template,
then an edit page that mints a template JWT on the server and mounts the embeddable
template editor in a client component. The API key must stay on the server.
```

## Check when Claude Code is done

- Upload a PDF and the editor opens with it.
- The browser receives only the JWT, never the API key.
- Next.js server actions accept 1 MB by default. Raise `experimental.serverActions.bodySizeLimit` for real contract PDFs.
