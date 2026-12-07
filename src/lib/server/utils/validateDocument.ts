// src/lib/server/utils/validateDocument.ts
import { fileTypeFromBuffer } from 'file-type';

const ALLOWED_TYPES: Record<string, string> = {
	'application/pdf': 'pdf',
	'image/jpeg': 'jpg',
	'image/png': 'png'
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MIN_FILE_SIZE = 1024; // 1KB — rejects empty/corrupt files

export interface DocumentValidationResult {
	valid: boolean;
	mimeType?: string;
	ext?: string;
	error?: string;
}

/**
 * Validates an uploaded file for KYC document processing.
 * Three-layer check: size limits, magic byte detection, allow-list.
 */
export async function validateDocument(file: File): Promise<DocumentValidationResult> {
	if (file.size > MAX_FILE_SIZE) {
		return { valid: false, error: 'File exceeds 10MB limit' };
	}
	if (file.size < MIN_FILE_SIZE) {
		return { valid: false, error: 'File is too small to be a valid document' };
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	const type = await fileTypeFromBuffer(buffer);

	if (!type) {
		return { valid: false, error: 'Unable to determine file type — upload a PDF, JPEG, or PNG' };
	}

	const ext = ALLOWED_TYPES[type.mime];
	if (!ext) {
		return {
			valid: false,
			error: `${type.ext?.toUpperCase() ?? 'This'} files are not accepted. Upload a PDF, JPEG, or PNG.`
		};
	}

	return { valid: true, mimeType: type.mime, ext };
}
