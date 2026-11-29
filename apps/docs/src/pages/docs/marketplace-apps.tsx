import { Code, H2, Step, Steps } from "@/components/ui";

export default function MarketplaceApps() {
  return (
    <>
      <p>
        The desktop's App Store runs small React apps and widgets. They get the connected server's terminal, files and
        stats through the <code>@termloop/react</code> SDK, and use TermLoop's own React and UI components.
      </p>
      <ul>
        <li><strong>Apps</strong> open in a window from the dock, Launchpad or a file type (e.g. Docker, Image Viewer).</li>
        <li><strong>Widgets</strong> sit on the desktop (e.g. Clock, Server Stats).</li>
      </ul>

      <H2>Create one</H2>
      <Steps>
        <Step title="Scaffold">
          <Code>{`npm create termloop-app my-app
npm create termloop-app my-widget -- --widget`}</Code>
        </Step>
        <Step title="Build">
          <Code>{`cd my-app
npm install
npm run build          # → dist/<id>.js`}</Code>
        </Step>
        <Step title="Add it to TermLoop">
          Put the bundle and icon under <code>packages/web/public</code>, add your manifest to the app or widget catalog,
          run <code>pnpm validate-catalog</code> and open a pull request. The full steps are in CONTRIBUTING.md.
        </Step>
      </Steps>

      <H2>A minimal app</H2>
      <Code lang="tsx" title="src/main.tsx">{`import { defineApp, type TermLoopSDK, type MarketplaceAppProps } from "@termloop/react";

defineApp("hello", (sdk: TermLoopSDK) => {
  const { ui, hooks } = sdk;

  function Hello({ connectionId }: MarketplaceAppProps) {
    const stats = hooks.useStats(connectionId);
    return <ui.Card>CPU: {stats.data?.cpu.usagePercent ?? "…"}%</ui.Card>;
  }

  return { default: Hello };
});`}</Code>
      <p>
        Hooks include <code>useConnection</code>, <code>useSSH</code>, <code>useSFTP</code>, <code>useStats</code> and{" "}
        <code>useFileList</code>; UI includes Button, Card, Dialog, Tabs and more.
      </p>
    </>
  );
}
