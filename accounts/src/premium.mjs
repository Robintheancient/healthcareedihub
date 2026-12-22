// Premium files live in a private S3 bucket, listed in its catalog.json. Members get a link that works for 5 minutes.
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const LINK_SECONDS = 300;

export function createPremium({ bucket, client = new S3Client({}) }) {
  return {
    async catalog() {
      try {
        const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: 'catalog.json' }));
        return JSON.parse(await res.Body.transformToString());
      } catch (err) {
        if (err.name === 'NoSuchKey') return [];   // nothing published yet
        throw err;
      }
    },
    link: (key) => getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: LINK_SECONDS }),
  };
}
