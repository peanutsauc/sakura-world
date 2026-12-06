# Security and credentials

Do not post API keys, `.env`, runtime files, complete host URLs, or unredacted logs in issues or pull requests. The `#host=...` fragment grants configuration rights; share the ordinary invite URL instead.

The default server binds to all interfaces to support multiplayer. Use `HOST=127.0.0.1` for local-only development. Public tunneling makes the game accessible to anyone with its link; stop the tunnel after testing. Room codes are convenient invitations, not account authentication.

Local inference should listen on loopback. The game restricts configurable local model endpoints to loopback and does not expose model files or command-execution tools to NPCs.

If a credential is accidentally committed, revoke/rotate it at its provider first. Removing it in a later commit does not remove it from Git history.

Report vulnerabilities privately through the repository owner's available contact or GitHub private vulnerability reporting if enabled; do not publish working credentials in a public issue. No private reporting channel is configured by this template.
