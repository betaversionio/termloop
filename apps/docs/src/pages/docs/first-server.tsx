import { Link } from "react-router";
import { Callout, H2, Screenshot, Step, Steps } from "@/components/ui";
import { shots } from "@/lib/images";

export default function FirstServer() {
  return (
    <>
      <p>Servers are saved once and then available everywhere: the web app, the CLI, VS Code and AI clients.</p>

      <H2>Add a server</H2>
      <Steps>
        <Step title="Open Servers">Click <strong>TermLoop</strong> in the top bar, then <strong>Add Server</strong>.</Step>
        <Step title="Enter the connection">
          <p>Give it a <strong>name</strong>, then the <strong>host</strong>, <strong>port</strong> (usually 22) and <strong>username</strong>.</p>
        </Step>
        <Step title="Choose how to log in">
          <ul>
            <li><strong>Password</strong>: type it in.</li>
            <li><strong>SSH key</strong>: pick a key saved in the <Link to="/docs/keychain">Keychain</Link>, or paste a private key. Leave <em>Save to Keychain</em> ticked to reuse it on other servers.</li>
          </ul>
        </Step>
        <Step title="Test and save">Click <strong>Test Connection</strong> to check the details, then save. Add tags and a colour to organise your list.</Step>
      </Steps>

      <H2>Import from ~/.ssh/config</H2>
      <p>
        Already have hosts in your SSH config? Choose <strong>Add Server → Import SSH Config</strong> and pick the hosts
        to add. Each <code>IdentityFile</code> is saved to the Keychain automatically as “<em>host</em> (imported)” and
        linked to that server.
      </p>
      <Callout type="note">
        Imported key paths are read on the machine running TermLoop, so they work when TermLoop runs on the same computer
        as your SSH config.
      </Callout>

      <H2>Open it</H2>
      <p>
        Click the server's card. TermLoop shows the connection as it happens, then lands on the server's{" "}
        <Link to="/docs/overview">overview</Link>. The server also gets its own <Link to="/docs/tabs">tab</Link> in the top bar.
      </p>
      <Screenshot src={shots.connection} alt="Connection screen" caption="The connection screen while a server connects." />
      <p>
        If the server can't be reached, you'll see the actual SSH error with <strong>Try again</strong> and{" "}
        <strong>Edit connection</strong>. See <Link to="/docs/troubleshooting">Troubleshooting</Link> for common causes.
      </p>

      <H2>From the terminal</H2>
      <p>You can add and open servers from the CLI too:</p>
      <ul>
        <li><code>termloop ssh add user@host</code> adds one interactively</li>
        <li><code>termloop ssh</code> picks a saved server and opens a shell right in your terminal</li>
      </ul>
    </>
  );
}
