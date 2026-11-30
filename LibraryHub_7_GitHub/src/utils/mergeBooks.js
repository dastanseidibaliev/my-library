export function mergeBooks(saved, defaults) {
  if (!Array.isArray(saved)) return defaults;

  // Сохраняем изменения администратора и удалённые книги.
  const byId = new Map(defaults.map(book => [String(book.id), book]));
  return saved.map(previous => {
    const current = byId.get(String(previous.id));
    if (!current) return previous;
    const outdatedCover = [`/covers/${previous.id}.svg`, `/covers/${previous.id}.png`, `/covers/${previous.id}-classic.svg`].includes(previous.cover);
    return { ...current, ...previous, fullText: current.fullText, readerContent: previous.readerContent?.length ? previous.readerContent : current.readerContent,
      readSources: current.readSources, cover: outdatedCover ? current.cover : previous.cover || current.cover };
  });
}

