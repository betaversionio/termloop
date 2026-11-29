import { Code, H2 } from "@/components/ui";

export default function DesktopApp() {
  return (
    <>
      <p>
        <code>apps/electron</code> wraps TermLoop in a native window. It starts (or reuses) the same local daemon as{" "}
        <code>npx termloop</code> and bundles it, so the packaged app needs no separate Node.js or npm install.
      </p>

      <H2>Run it from source</H2>
      <Code>{`pnpm build:pkg                          # from the repo root: builds the CLI it runs
pnpm --filter termloop-desktop start`}</Code>

      <H2>Build an installer</H2>
      <Code>pnpm --filter termloop-desktop dist</Code>
      <p>
        Produces a <code>.dmg</code>, <code>.exe</code> or AppImage depending on your OS. Builds aren't code-signed yet,
        so macOS and Windows will warn about an unknown developer.
      </p>

      <H2>Icons</H2>
      <p>
        App icons are generated from <code>packages/brand/icons/app-icon.svg</code> in the colours of the shared brand theme. After changing either, run{" "}
        <code>pnpm icons</code> at the repo root.
      </p>
    </>
  );
}
