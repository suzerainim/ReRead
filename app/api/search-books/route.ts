import { type NextRequest, NextResponse } from "next/server"

// API для поиска книг через Anna's Archive
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const query = searchParams.get("q")

  if (!query) {
    return NextResponse.json({ error: "Введите поисковый запрос" }, { status: 400 })
  }

  try {
    // 1. Поиск через Google Books (лучшие метаданные и обложки)
    const googlePromise = fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=8&langRestrict=ru,en`)
      .then(res => res.json())
      .catch(() => ({ items: [] }));

    // 2. Поиск через Open Library (хороший источник для классики)
    const openLibPromise = fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=5`)
      .then(res => res.json())
      .catch(() => ({ docs: [] }));

    const [googleData, openLibData] = await Promise.all([googlePromise, openLibPromise]);

    const results: any[] = [];

    // Обработка Google результатов
    if (googleData.items) {
      googleData.items.forEach((item: any) => {
        const info = item.volumeInfo;
        const title = info.title;
        const author = info.authors?.join(", ") || "Неизвестный автор";
        const lang = info.language || "ru";

        results.push({
          id: `google-${item.id}`,
          title,
          author,
          year: info.publishedDate?.split("-")[0] || "",
          language: lang.toUpperCase(),
          thumbnail: info.imageLinks?.thumbnail,
          source: "Google Books",
          links: {
            annas_li: `https://annas-archive.li/search?q=${encodeURIComponent(title + " " + author)}`,
            annas_pm: `https://annas-archive.pm/search?q=${encodeURIComponent(title + " " + author)}`,
            libgen: `http://libgen.is/search.php?req=${encodeURIComponent(title + " " + author)}`,
            zlib: `https://z-library.se/s/${encodeURIComponent(title + " " + author)}`
          }
        });
      });
    }

    // Добавляем результаты из Open Library, если их нет в Google
    if (openLibData.docs) {
      openLibData.docs.forEach((doc: any) => {
        const title = doc.title;
        if (!results.some(r => r.title.toLowerCase() === title.toLowerCase())) {
          const author = doc.author_name?.join(", ") || "Неизвестный автор";
          const query = encodeURIComponent(title + " " + author);

          // Проверяем наличие прямой загрузки (Internet Archive ID)
          const iaId = doc.ia?.[0];
          const directDownload = iaId ? `https://archive.org/download/${iaId}/${iaId}.epub` : null;

          results.push({
            id: `ol-${doc.key.replace('/works/', '')}`,
            title,
            author,
            year: doc.first_publish_year || "",
            language: (doc.language?.[0] || "RU").toUpperCase(),
            thumbnail: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
            source: "Open Library",
            directDownload, // Поле для прямой загрузки
            links: {
              annas_li: `https://annas-archive.li/search?q=${query}`,
              annas_pm: `https://annas-archive.pm/search?q=${query}`,
              libgen: `https://libgen.li/index.php?req=${query}`,
              zlib: `https://z-library.sk/s/${query}`
            }
          });
        }
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Ошибка при выполнении поиска" }, { status: 500 });
  }
}
