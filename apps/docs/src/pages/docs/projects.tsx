import { H2 } from "@/components/ui";

export default function Projects() {
  return (
    <>
      <p>
        Projects group the servers and storage buckets that belong together, like an app's production servers and its
        asset bucket, so you can find them in one place.
      </p>
      <H2>Using projects</H2>
      <ul>
        <li>Create one from <strong>Projects → New Project</strong>.</li>
        <li>Open a project to add servers and buckets to it.</li>
        <li>Click any server or bucket in a project to open it.</li>
      </ul>
    </>
  );
}
