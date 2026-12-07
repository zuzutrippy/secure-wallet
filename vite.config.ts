import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import JavaScriptObfuscator from 'javascript-obfuscator';

/**
 * Obfuscate client-side JavaScript in production builds.
 *
 * SvelteKit + Vite run the client and server (SSR) outputs as two environments
 * within ONE `vite build` invocation — so `apply`/`isSsrBuild` can't exclude the
 * server here (the top-level build isn't "the SSR build"). Server-side
 * obfuscation breaks SSR hydration, dynamic imports, Better Auth session
 * resolution, and DB queries, so we hard-gate on `this.environment.name` and
 * only touch the `client` environment's output.
 *
 * We obfuscate in `generateBundle` (the last stage before chunks are written)
 * rather than `renderChunk`, because Vite's esbuild minifier also runs in
 * `renderChunk` and would rename our obfuscated locals back to short names.
 * `generateBundle` runs after all minification, so obfuscation is the final pass.
 * (We can't use the `transformIndexHtml` path that SPA obfuscator plugins rely
 * on — SvelteKit's SSR client build has no HTML entry point, so it never fires.)
 *
 * Conservative profile: renames function-local identifiers to hex + compacts
 * whitespace + simplifies expressions. `renameGlobals: false` keeps top-level
 * (exported) bindings intact so cross-chunk imports and `__vite__mapDeps` still
 * resolve; `stringArray`/`controlFlowFlattening`/`selfDefending` stay OFF because
 * they break Svelte hydration markers or slow the runtime.
 */
function obfuscateClient(): Plugin {
	return {
		name: 'obfuscate-client',
		apply: 'build',
		enforce: 'post',
		generateBundle(_options, bundle) {
			// Only obfuscate the CLIENT environment — never SSR/server output.
			if (this.environment?.name !== 'client') return;

			for (const file of Object.values(bundle)) {
				// Only obfuscate emitted JS chunks; leave assets (CSS, etc.) alone.
				if (file.type !== 'chunk' || !file.fileName.endsWith('.js')) continue;

				const result = JavaScriptObfuscator.obfuscate(file.code, {
					// ── Conservative profile for SSR-safe client obfuscation ──
					compact: true,
					simplify: true,
					identifierNamesGenerator: 'hexadecimal',
					renameGlobals: false, // MUST be false — preserves exported/global bindings
					ignoreImports: true, // preserve import(...) specifiers for code splitting

					// ── Disabled for stability ──
					controlFlowFlattening: false, // slows runtime significantly
					deadCodeInjection: false, // inflates bundle size
					debugProtection: false, // breaks browser dev tools
					debugProtectionInterval: 0,
					selfDefending: false, // breaks SSR + code formatting checks
					disableConsoleOutput: false, // keep console for production debugging
					numbersToExpressions: false, // marginal benefit, adds runtime cost

					// ── String array: OFF ──
					// Encoding strings into a shared array breaks Svelte hydration markers
					// and Vite's __vite__mapDeps chunk map.
					stringArray: false,
					splitStrings: false,

					sourceMap: false
				});

				file.code = result.getObfuscatedCode();
			}
		}
	};
}

export default defineConfig({
	plugins: [tailwindcss(), sveltekit(), obfuscateClient()]
});
