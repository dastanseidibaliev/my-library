export function canRead(book) {
  return Boolean(book.pdf || book.fullText || book.readerContent?.length || book.readSources?.length);
}
