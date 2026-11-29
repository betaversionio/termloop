---
title: Cloud storage
description: S3, Cloudflare R2, MinIO and Google Cloud Storage buckets.
icon: DeveloperCloud
keywords: s3 r2 minio gcs bucket account id region
---

Connect your object storage and browse buckets like folders: Amazon S3, Cloudflare R2, MinIO, any S3-compatible service, and Google Cloud Storage.

![Browsing a Cloudflare R2 bucket](../images/24-storage-explorer.png)

## Add a storage account

1. **Open Storage**

   Go to **Storage** in the home sidebar and click **Add Credential**.

1. **Pick the type and provider**

   Choose **S3 Compatible** (then AWS S3, Cloudflare R2, MinIO or Other), or **Google Cloud Storage**.

1. **Fill in the details**

   See the table below for what each provider needs.

1. **Test and save**

   Click **Test Connection**, then **Add Credential**. The account opens in its own tab.

| Provider | What to enter |
| --- | --- |
| **AWS S3** | Region (e.g. `us-east-1`), access key ID and secret. Leave the endpoint empty. |
| **Cloudflare R2** | Your **Account ID** (or the full S3 API URL), access key ID and secret. No region needed. |
| **MinIO** | Endpoint URL such as `http://localhost:9000`, access key and secret. Region is optional. |
| **Other** | The provider's S3 endpoint URL, keys, and region if it asks for one |
| **Google Cloud Storage** | A service account JSON key, imported as a file or pasted |

## Cloudflare R2

Find your Account ID in the Cloudflare dashboard under **R2 → Overview → Account Details**, and create an R2 API token for the access key and secret. R2 has no regions, so the region field is hidden.

> [!TIP] Token limited to specific buckets?
> Bucket-scoped R2 tokens can't list buckets. Enter the bucket's name as **Default Bucket** and TermLoop uses that bucket for the connection test and the bucket list.

## Browsing buckets

- The account's sidebar lists its buckets. Pick one to browse it.
- See object counts and total size, switch grid and list views, and move through folders.
- Upload, download and delete files.

![Storage accounts](../images/25-storage-credentials.png)

## From the CLI

Paths look like `<account>:<bucket>/<path>`, or `<account>:/<path>` for the default bucket.

```bash
termloop storage                         # browse interactively
termloop storage ls r2:site/assets       # list a folder
termloop storage put -r ./dist r2:site/  # upload a folder
termloop storage url r2:site/logo.png    # presigned link (1 hour)
```

More in the [CLI reference](./cli.md#storage).
