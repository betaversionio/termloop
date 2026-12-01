# TermLoop docs

The TermLoop documentation, rendered at **https://betaversionio.github.io/termloop/** by [`apps/docs`](../apps/docs). Edit the Markdown here; page order and sections come from [`_meta.json`](./_meta.json).

## Writing a page

- **Frontmatter**: `title`, `description`, `icon` (a `@betaversion/icons-react` name) and optional `keywords` for search. Don't add an `# H1`; the title comes from frontmatter.
- **Headings**: `##` sections appear in "On this page". Give one a custom anchor with `## Heading {#anchor}`.
- **Code**: fenced blocks with a language (`bash` shows `$` prompts); add a title with ```` ```json title="file.json" ````.
- **Callouts**: `> [!NOTE]`, `> [!TIP]` or `> [!WARNING]`, optionally followed by a title on the same line.
- **Screenshots**: `![alt](../images/file.png "caption")`.
- **Steps**: an ordered list whose items start with a bold title.
- **Links**: to other pages as `./page.md#anchor`. Keys: `<kbd>Ctrl</kbd>`. Tables: GFM.
- **Desktop downloads**: `<download-buttons></download-buttons>` on its own line renders the OS-detecting download panel (`apps/docs/src/components/download.tsx`).

## Pages

**Getting started**: [Introduction](./introduction.md) · [Installation](./installation.md) · [Add your first server](./first-server.md)

**Using TermLoop**: [Server overview](./overview.md) · [Terminal](./terminal.md) · [Tabs](./tabs.md) · [Files](./files.md) · [Monitor](./monitor.md) · [Port forwarding](./port-forwarding.md) · [Cloud storage](./storage.md) · [Keychain](./keychain.md) · [Desktop & App Store](./desktop.md) · [Projects](./projects.md) · [Settings](./settings.md)

**CLI & integrations**: [CLI reference](./cli.md) · [MCP & AI clients](./mcp.md) · [VS Code extension](./vscode.md) · [Desktop app](./desktop-app.md) · [Build marketplace apps](./marketplace-apps.md)

**Reference**: [Configuration](./configuration.md) · [Troubleshooting](./troubleshooting.md)
