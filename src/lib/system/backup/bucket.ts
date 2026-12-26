import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { workersContext } from "@/lib/runtime";

export interface BackupBucket {
  name: string;
  put(key: string, body: Uint8Array): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<{ key: string; uploaded?: Date }[]>;
}

interface KvStore {
  put(key: string, value: Uint8Array, options: { metadata: { uploaded: string } }): Promise<void>;
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
  list(options: { prefix: string; cursor?: string }): Promise<{
    keys: { name: string; metadata?: { uploaded?: string } }[];
    list_complete: boolean;
    cursor?: string;
  }>;
}

/** Keeps backups apart from the rendered pages in the same store. */
const KV_PREFIX = "backups/";

function kvBucket(kv: KvStore): BackupBucket {
  return {
    name: "Cloudflare KV",
    put: (key, body) => kv.put(KV_PREFIX + key, body, { metadata: { uploaded: new Date().toISOString() } }),
    async get(key) {
      const value = await kv.get(KV_PREFIX + key, "arrayBuffer");
      return value && Buffer.from(value);
    },
    delete: (key) => kv.delete(KV_PREFIX + key),
    async list(prefix = "") {
      const found: { key: string; uploaded?: Date }[] = [];
      let cursor: string | undefined;
      do {
        const page = await kv.list({ prefix: KV_PREFIX + prefix, cursor });
        for (const { name, metadata } of page.keys) {
          found.push({
            key: name.slice(KV_PREFIX.length),
            uploaded: metadata?.uploaded ? new Date(metadata.uploaded) : undefined,
          });
        }
        cursor = page.list_complete ? undefined : page.cursor;
      } while (cursor);
      return found;
    },
  };
}

function r2Bucket(s3: S3Client, Bucket: string): BackupBucket {
  return {
    name: `Cloudflare R2 bucket '${Bucket}'`,
    async put(Key, Body) {
      await s3.send(new PutObjectCommand({ Bucket, Key, Body }));
    },
    async get(Key) {
      const { Body } = await s3.send(new GetObjectCommand({ Bucket, Key }));
      return Body ? Buffer.from(await Body.transformToByteArray()) : null;
    },
    async delete(Key) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key }));
    },
    async list(Prefix) {
      const found: { key: string; uploaded?: Date }[] = [];
      let ContinuationToken: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }));
        for (const item of page.Contents ?? []) {
          if (item.Key) found.push({ key: item.Key, uploaded: item.LastModified });
        }
        ContinuationToken = page.NextContinuationToken;
      } while (ContinuationToken);
      return found;
    },
  };
}

/**
 * Where backups are kept: the site's own KV store on Cloudflare, or the R2
 * bucket named in .env elsewhere. Null when neither is set up.
 */
export function backupBucket(): BackupBucket | null {
  const kv = workersContext()?.env.NEXT_INC_CACHE_KV as KvStore | undefined;
  if (kv) return kvBucket(kv);

  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BACKUP_BUCKET_NAME } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BACKUP_BUCKET_NAME) return null;
  return r2Bucket(
    new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    }),
    R2_BACKUP_BUCKET_NAME,
  );
}
