// Tests move time forward with TEST_CLOCK_OFFSET_MS to check that things expire.
export function clock(env) {
  const offset = Number(env.TEST_CLOCK_OFFSET_MS || 0);
  return () => Date.now() + offset;
}
