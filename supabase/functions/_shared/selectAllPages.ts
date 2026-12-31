// PostgREST returns at most a configured number of rows per request
// (Supabase default 1,000). PAGE_SIZE is kept well below that default so a
// full page is never mistaken for the end of the list if the cap is lowered,
// as long as the cap stays at or above PAGE_SIZE (#53).
export const PAGE_SIZE = 500;

export interface PageRow {
  id: string;
}

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads every row by keyset paging: each page asks for rows with id greater
 * than the last id of the previous page, ordered by id. Unlike offset paging,
 * rows inserted or deleted while paging cannot shift later pages, so no row is
 * skipped or returned twice because of a concurrent write.
 */
export async function selectAllPages<T extends PageRow>(
  page: (afterId: string | null, limit: number) => PageResult<T>,
): Promise<T[]> {
  const all: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    const { data, error } = await page(afterId, PAGE_SIZE);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    afterId = rows[rows.length - 1].id;
  }
  return all;
}
