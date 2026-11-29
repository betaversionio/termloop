import { H2, Table } from "@/components/ui";

export default function Tabs() {
  return (
    <>
      <p>
        The top bar works like a browser. The <strong>TermLoop</strong> tab is home (your servers, projects, storage and
        settings). Every server or storage account you open gets its own tab after it.
      </p>

      <H2>Working with tabs</H2>
      <ul>
        <li>The active tab is raised, with a glowing amber stripe on its left edge.</li>
        <li>Switching between server tabs keeps you on the same section, e.g. Terminal to Terminal.</li>
        <li>Drag tabs to reorder them. Close one with its <strong>✕</strong>.</li>
        <li>Open tabs are saved and come back after a reload. Tabs for deleted servers are removed automatically.</li>
      </ul>

      <H2>Right-click menu</H2>
      <Table
        head={["Action", "What it does"]}
        rows={[
          [<strong>Split terminal right / down</strong>, "Adds a pane with this server or any other one"],
          [<strong>Rename…</strong>, "Renames the server or storage account"],
          [<strong>Duplicate</strong>, "Saves a copy (including its login) as “name (copy)” and opens it"],
          [<strong>Copy user@host</strong>, "Copies the SSH address (the name for storage)"],
          [<strong>Settings</strong>, "Opens the server's or account's settings"],
          [<strong>Close / Close others / Close tabs to the right</strong>, "Closes tabs; closing a server's tab ends its terminals"],
        ]}
      />
    </>
  );
}
