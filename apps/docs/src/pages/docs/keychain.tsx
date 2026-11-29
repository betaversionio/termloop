import { Link } from "react-router";
import { Callout, H2 } from "@/components/ui";

export default function Keychain() {
  return (
    <>
      <p>
        Save an SSH key once and use it for as many servers as you like. Update the key in one place and every server
        using it picks up the change.
      </p>

      <H2>Adding keys</H2>
      <ul>
        <li><strong>Keychain → Add Key</strong>: give it a name, then either paste the private key or point to a key file on the machine running TermLoop. Add the passphrase if the key has one.</li>
        <li><strong>While adding a server</strong>: paste a key and leave <em>Save to Keychain</em> ticked; it's saved as “<em>server</em> key”.</li>
        <li><strong>Importing ~/.ssh/config</strong>: each <code>IdentityFile</code> is saved automatically.</li>
      </ul>

      <H2>Using keys</H2>
      <p>
        When a server's login is <strong>SSH key</strong>, choose a saved key from the <strong>Key</strong> picker. Server
        cards show which key a server uses.
      </p>

      <H2>Where a key is used</H2>
      <p>Each key's card lists the servers that log in with it, or says it isn't used yet.</p>
      <Callout type="note" title="Deleting keys">
        A key that servers still use can't be deleted: TermLoop lists those servers so you can switch them to another
        key or a password first. Deleting never touches key files on disk.
      </Callout>
      <p>See also: <Link to="/docs/first-server">adding a server</Link>.</p>
    </>
  );
}
