/** Reads a logo the person picked. Throws a message they can act on when it cannot be used. */
export async function readLogo(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Logo must be PNG, JPEG, or WebP.');
  if (file.size > 250 * 1024) throw new Error('Logo file must be 250 KB or smaller.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('That file could not be read. Try another one.'));
    reader.readAsDataURL(file);
  });
}
