/** Runs once when the app starts. On the PC it reads the saved queue, so waiting pictures go on without a visitor asking. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.BOOTH_URL) return;
  const { resume } = await import('./lib/store');
  void resume().catch((e) => console.error('The saved queue could not be read:', e));
}
