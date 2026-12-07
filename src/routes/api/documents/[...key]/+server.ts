// src/routes/api/documents/[...key]/+server.ts
import { fileTypeFromBuffer } from 'file-type';
import { getDocument } from '$lib/server/providers/storageProvider';
import { findUserIdByFileKey } from '$lib/server/queries/kycQueries';
import { getUserRoleByUserId } from '$lib/server/queries/userQueries';
import type { RequestHandler } from './$types';

/**
 * Authenticated KYC document serving.
 * Owners and admins only. Content-Type derived from magic bytes.
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return new Response('Unauthorized', { status: 401 });
	}

	const fileKey = params.key;
	if (!fileKey) {
		return new Response('Not found', { status: 404 });
	}

	// Ownership check — look up the owner by fileKey in the DB.
	// (The fileKey path uses a readable user dir, not the raw userId.)
	const ownerId = await findUserIdByFileKey(fileKey);
	const isOwner = ownerId !== null && ownerId === locals.user.id;

	let isAdmin = false;
	if (!isOwner) {
		const role = await getUserRoleByUserId(locals.user.id);
		isAdmin = role === 'admin';
	}

	if (!isAdmin && !isOwner) {
		return new Response('Forbidden', { status: 403 });
	}

	const buffer = await getDocument(fileKey);
	if (!buffer) {
		return new Response('Not found', { status: 404 });
	}

	const type = await fileTypeFromBuffer(buffer);
	const mimeType = type?.mime ?? 'application/octet-stream';
	const ext = type?.ext ?? 'bin';

	return new Response(new Uint8Array(buffer), {
		headers: {
			'Content-Type': mimeType,
			'Content-Disposition': `inline; filename="document.${ext}"`,
			'Cache-Control': 'private, no-cache',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
