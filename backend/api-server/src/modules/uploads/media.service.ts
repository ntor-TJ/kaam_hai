import crypto from "node:crypto";

/** A place the client can upload a file to, plus the URL to persist afterwards. */
export interface UploadTarget {
  uploadUrl: string;
  publicUrl: string;
  method: string;
  fields?: Record<string, string> | null;
}

export interface MediaProvider {
  createUploadTarget(kind: string, contentType: string): Promise<UploadTarget>;
}

/**
 * Dev provider — no real storage. Returns a stub target; the mobile app should
 * fall back to the local image URI for preview until Cloudinary/S3 is configured.
 */
class DevMediaProvider implements MediaProvider {
  async createUploadTarget(kind: string): Promise<UploadTarget> {
    const id = crypto.randomUUID();
    return {
      uploadUrl: "about:blank#dev-no-storage",
      publicUrl: `https://dev.local/uploads/${kind}/${id}`,
      method: "PUT",
      fields: null,
    };
  }
}

/**
 * Cloudinary signed upload. Returns a POST target + signature fields the client
 * submits as multipart form-data. `publicUrl` is derived from the public_id.
 */
class CloudinaryMediaProvider implements MediaProvider {
  private readonly folder = "kaamhai";
  constructor(
    private cloud: string,
    private apiKey: string,
    private apiSecret: string,
  ) {}

  async createUploadTarget(kind: string): Promise<UploadTarget> {
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `${kind}/${crypto.randomUUID()}`;
    // Cloudinary signature: SHA1 of the alphabetically-sorted params + secret.
    const toSign = `folder=${this.folder}&public_id=${publicId}&timestamp=${timestamp}`;
    const signature = crypto
      .createHash("sha1")
      .update(`${toSign}${this.apiSecret}`)
      .digest("hex");
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${this.cloud}/auto/upload`,
      publicUrl: `https://res.cloudinary.com/${this.cloud}/image/upload/${this.folder}/${publicId}`,
      method: "POST",
      fields: {
        api_key: this.apiKey,
        timestamp: String(timestamp),
        signature,
        public_id: publicId,
        folder: this.folder,
      },
    };
  }
}

function selectMediaProvider(): MediaProvider {
  const cloud = process.env["CLOUDINARY_CLOUD_NAME"];
  const apiKey = process.env["CLOUDINARY_API_KEY"];
  const apiSecret = process.env["CLOUDINARY_API_SECRET"];
  if (cloud && apiKey && apiSecret) {
    return new CloudinaryMediaProvider(cloud, apiKey, apiSecret);
  }
  return new DevMediaProvider();
}

export const mediaProvider: MediaProvider = selectMediaProvider();
