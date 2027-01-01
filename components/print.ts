/** Prints one picture as a 4 x 6 inch photo with a white border and its name below. */
export async function printPicture(src: string, caption: string) {
  const sheet = document.createElement('div');
  sheet.className = 'print-sheet';
  const img = new Image();
  img.src = src;
  const name = document.createElement('p');
  name.textContent = caption.charAt(0).toUpperCase() + caption.slice(1);
  sheet.append(img, name);
  document.body.append(sheet);
  await img.decode().catch(() => {});
  // Some phones return from print() at once, so the sheet stays until printing really ends.
  addEventListener('afterprint', () => sheet.remove(), { once: true });
  setTimeout(() => sheet.remove(), 120_000);
  print();
}
