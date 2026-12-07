// src/lib/server/providers/storageProvider.ts
import { mkdir, writeFile, readFile, readdir, unlink, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { env } from '$env/dynamic/private';

// ============ Configuration ============

// STORAGE_PROVIDER=s3  → use S3/MinIO
// STORAGE_PROVIDER=    → use local filesystem (default for dev)
function getConfig() {
	return {
		useS3: env.STORAGE_PROVIDER === 's3',
		bucket: env.STORAGE_BUCKET ?? 'cypher-documents',
		localRoot: env.UPLOAD_PATH || './uploads'
	};
}

// ============ S3 Client (lazy-initialized) ============

let _s3Client: any = null;

async function getS3Client() {
	if (_s3Client) return _s3Client;

	const { S3Client } = await import('@aws-sdk/client-s3');
	_s3Client = new S3Client({
		region: 'auto',
		endpoint: env.STORAGE_ENDPOINT,
		credentials: {
			accessKeyId: env.STORAGE_ACCESS_KEY!,
			secretAccessKey: env.STORAGE_SECRET_KEY!
		},
		forcePathStyle: true // Required for MinIO
	});

	return _s3Client;
}

// ============ Shared Types & Helpers ============

export interface StorageResult {
	success: boolean;
	fileKey?: string;
	error?: string;
}

/**
 * Generates a safe, readable directory name from the user's full name + ID.
 * "Hanz Golden" + "a3f2..." → "h.golden_a3f2"
 */
export function generateUserDir(fullName: string, userId: string): string {
	const parts = fullName.trim().toLowerCase().split(/\s+/);
	const initial = parts[0]?.[0] ?? 'u';
	const lastName = parts[parts.length - 1] ?? 'unknown';
	const safeName = lastName.replace(/[^a-z0-9]/g, '');
	const shortId = userId.slice(0, 4);
	return `${initial}.${safeName}_${shortId}`;
}

// ============ Upload ============

/**
 * Upload a document to persistent storage (S3/MinIO or local filesystem).
 * Path: kyc/{userDir}/{docType}_v{version}_{uuid}.{ext}
 */
export async function uploadDocument(
	userId: string,
	userDir: string,
	docType: string,
	buffer: Buffer,
	ext: string,
	version: number = 1
): Promise<StorageResult> {
	const fileKey = `kyc/${userDir}/${docType}_v${version}_${crypto.randomUUID()}.${ext}`;
	const config = getConfig();

	try {
		if (config.useS3) {
			const s3 = await getS3Client();
			const { PutObjectCommand } = await import('@aws-sdk/client-s3');
			await s3.send(
				new PutObjectCommand({
					Bucket: config.bucket,
					Key: fileKey,
					Body: buffer
				})
			);
		} else {
			const fullPath = join(config.localRoot, fileKey);
			await mkdir(dirname(fullPath), { recursive: true });
			await writeFile(fullPath, buffer);
		}

		return { success: true, fileKey };
	} catch (err) {
		console.error('[storage] uploadDocument failed for', userId, err);
		return { success: false, error: 'Failed to store document' };
	}
}

// ============ Download ============

/**
 * Retrieve a document from storage. Returns null if missing.
 */
export async function getDocument(fileKey: string): Promise<Buffer | null> {
	const config = getConfig();

	try {
		if (config.useS3) {
			const s3 = await getS3Client();
			const { GetObjectCommand } = await import('@aws-sdk/client-s3');
			const res = await s3.send(
				new GetObjectCommand({
					Bucket: config.bucket,
					Key: fileKey
				})
			);
			const bytes = await res.Body!.transformToByteArray();
			return Buffer.from(bytes);
		} else {
			const fullPath = join(config.localRoot, fileKey);
			return await readFile(fullPath);
		}
	} catch {
		return null;
	}
}

// ============ Delete ============

/**
 * Delete a document from storage. Idempotent.
 */
export async function deleteDocument(fileKey: string): Promise<void> {
	const config = getConfig();

	try {
		if (config.useS3) {
			const s3 = await getS3Client();
			const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
			await s3.send(
				new DeleteObjectCommand({
					Bucket: config.bucket,
					Key: fileKey
				})
			);
		} else {
			const fullPath = join(config.localRoot, fileKey);
			await unlink(fullPath);
		}
	} catch {
		// Idempotent — file already gone or never existed
	}
}

// ============ Exists ============

/**
 * Check if a document exists in storage.
 */
export async function documentExists(fileKey: string): Promise<boolean> {
	const config = getConfig();

	try {
		if (config.useS3) {
			const s3 = await getS3Client();
			const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
			await s3.send(
				new HeadObjectCommand({
					Bucket: config.bucket,
					Key: fileKey
				})
			);
			return true;
		} else {
			await access(join(config.localRoot, fileKey));
			return true;
		}
	} catch {
		return false;
	}
}

// ============ Next Version ============

/**
 * Returns the next version number for a given docType in the user's dir.
 * S3: lists objects with prefix. Local: reads directory.
 */
export async function getNextVersion(userDir: string, docType: string): Promise<number> {
	const config = getConfig();
	const prefix = `kyc/${userDir}/`;

	try {
		let fileNames: string[] = [];

		if (config.useS3) {
			const s3 = await getS3Client();
			const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
			const res = await s3.send(
				new ListObjectsV2Command({
					Bucket: config.bucket,
					Prefix: prefix
				})
			);
			fileNames = (res.Contents ?? [])
				.map((obj: { Key?: string }) => obj.Key?.replace(prefix, '') ?? '')
				.filter(Boolean);
		} else {
			const dir = join(config.localRoot, prefix);
			fileNames = await readdir(dir);
		}

		const versions = fileNames
			.filter((f) => f.startsWith(`${docType}_v`))
			.map((f) => {
				const match = f.match(/_v(\d+)_/);
				return match ? Number.parseInt(match[1], 10) : 0;
			});

		return versions.length === 0 ? 1 : Math.max(...versions) + 1;
	} catch {
		return 1;
	}
}
