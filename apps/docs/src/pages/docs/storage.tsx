import { Link } from "react-router";
import { Callout, Code, H2, Screenshot, Step, Steps, Table } from "@/components/ui";
import { shots } from "@/lib/images";

export default function Storage() {
  return (
    <>
      <p>Connect your object storage and browse buckets like folders: Amazon S3, Cloudflare R2, MinIO, any S3-compatible service, and Google Cloud Storage.</p>
      <Screenshot src={shots.storageExplorer} alt="Browsing a Cloudflare R2 bucket" />

      <H2>Add a storage account</H2>
      <Steps>
        <Step title="Open Storage">Go to <strong>Storage</strong> in the home sidebar and click <strong>Add Credential</strong>.</Step>
        <Step title="Pick the type and provider">Choose <strong>S3 Compatible</strong> (then AWS S3, Cloudflare R2, MinIO or Other), or <strong>Google Cloud Storage</strong>.</Step>
        <Step title="Fill in the details">See the table below for what each provider needs.</Step>
        <Step title="Test and save">Click <strong>Test Connection</strong>, then <strong>Add Credential</strong>. The account opens in its own tab.</Step>
      </Steps>

      <Table
        head={["Provider", "What to enter"]}
        rows={[
          [<strong>AWS S3</strong>, <>Region (e.g. <code>us-east-1</code>), access key ID and secret. Leave the endpoint empty.</>],
          [<strong>Cloudflare R2</strong>, <>Your <strong>Account ID</strong> (or the full S3 API URL), access key ID and secret. No region needed.</>],
          [<strong>MinIO</strong>, <>Endpoint URL such as <code>http://localhost:9000</code>, access key and secret. Region is optional.</>],
          [<strong>Other</strong>, "The provider's S3 endpoint URL, keys, and region if it asks for one"],
          [<strong>Google Cloud Storage</strong>, "A service account JSON key, imported as a file or pasted"],
        ]}
      />

      <H2>Cloudflare R2</H2>
      <p>
        Find your Account ID in the Cloudflare dashboard under <strong>R2 → Overview → Account Details</strong>, and
        create an R2 API token for the access key and secret. R2 has no regions, so the region field is hidden.
      </p>
      <Callout type="tip" title="Token limited to specific buckets?">
        Bucket-scoped R2 tokens can't list buckets. Enter the bucket's name as <strong>Default Bucket</strong> and
        TermLoop uses that bucket for the connection test and the bucket list.
      </Callout>

      <H2>Browsing buckets</H2>
      <ul>
        <li>The account's sidebar lists its buckets. Pick one to browse it.</li>
        <li>See object counts and total size, switch grid and list views, and move through folders.</li>
        <li>Upload, download and delete files.</li>
      </ul>
      <Screenshot src={shots.storageCredentials} alt="Storage accounts" />

      <H2>From the CLI</H2>
      <p>Paths look like <code>&lt;account&gt;:&lt;bucket&gt;/&lt;path&gt;</code>, or <code>&lt;account&gt;:/&lt;path&gt;</code> for the default bucket.</p>
      <Code>{`termloop storage                         # browse interactively
termloop storage ls r2:site/assets       # list a folder
termloop storage put -r ./dist r2:site/  # upload a folder
termloop storage url r2:site/logo.png    # presigned link (1 hour)`}</Code>
      <p>More in the <Link to="/docs/cli#storage">CLI reference</Link>.</p>
    </>
  );
}
