import { Link } from "react-router";
import { Callout, H2 } from "@/components/ui";

export default function Files() {
  return (
    <>
      <p>Browse a server's file system over SFTP, with nothing to install on the server.</p>

      <H2>Browsing</H2>
      <ul>
        <li>Open <strong>Files</strong> from the server's sidebar or overview.</li>
        <li>Switch between <strong>grid</strong> and <strong>list</strong> views. The list shows size, modified date and permissions.</li>
        <li>Move back and forward through folders and refresh at any time.</li>
      </ul>

      <H2>Managing files</H2>
      <ul>
        <li><strong>Upload</strong> files from your computer into the current folder</li>
        <li><strong>Download</strong> single files or whole folders</li>
        <li><strong>Delete</strong> files and folders, with a confirmation first</li>
      </ul>
      <Callout type="tip" title="Editing">
        To edit text files, use the <strong>TextEdit</strong> app on the server's <Link to="/docs/desktop">desktop</Link>,
        or open the server's files in <Link to="/docs/vscode">VS Code</Link>.
      </Callout>

      <H2>From the terminal</H2>
      <p>
        For scripted transfers between your machine and cloud buckets, see <code>termloop storage</code> in the{" "}
        <Link to="/docs/cli">CLI reference</Link>.
      </p>
    </>
  );
}
