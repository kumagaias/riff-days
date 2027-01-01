.PHONY: test test-rls check catalog-check

test:
	pnpm run test

# Needs `aws amplifygen3 local run`.
test-rls:
	AMPLIFY_BACKEND_URL=$$(node -p "require('./amplify.local.json').local.endpoint") \
	AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local node --test tests/integration/rls.test.mjs tests/integration/board.test.mjs tests/integration/quick.test.mjs tests/integration/v2.test.mjs

check:
	pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build

# Reports new studio branches and festival dates on the official pages.
catalog-check:
	node scripts/catalog-check.mjs
