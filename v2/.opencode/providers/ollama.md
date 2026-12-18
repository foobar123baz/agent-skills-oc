# Ollama Cloud tool-calling caveat

Upstream issue `ollama/ollama#16066` is still open (fix PR #16523 unmerged):
Ollama Cloud may truncate `tool_call` arguments or return `502 Bad Gateway` /
`unexpected EOF` when a tool emits large content.

If a `write` tool call fails or the file looks truncated:

- do not retry the same full-file write unchanged;
- prefer `edit` for existing files;
- split large new files into chunks, or write them via `bash` with a quoted heredoc:

```bash
cat <<'EOF' > <file>
<content>
EOF
```

- read back large files after writing to verify completeness.
