// Диагностика: проверяем что в chapters книги
const bookId = new URLSearchParams(window.location.search).get('book')
if (bookId) {
    const key = `supabase.auth.token`
    // Загружаем книгу из localStorage или используем console

    console.log('=== BOOK DIAGNOSTICS ===')
    console.log('Book ID:', bookId)

    // Проверяем есть ли images в localStorage
    const imagesJson = localStorage.getItem(`book_images_${bookId}`)
    if (imagesJson) {
        const images = JSON.parse(imagesJson)
        console.log('✅ Images in localStorage:', Object.keys(images).length)
    } else {
        console.log('❌ No images in localStorage for this book')
    }

    // Проверяем первую главу
    fetch(`/api/books/${bookId}`)
        .then(r => r.json())
        .then(book => {
            if (book.chapters && book.chapters[0]) {
                const firstChapter = book.chapters[0]
                console.log('Chapter title:', firstChapter.title)
                console.log('Chapter content length:', firstChapter.content.length)
                console.log('First 200 chars:', firstChapter.content.substring(0, 200))

                // Проверяем на base64
                const hasBase64 = firstChapter.content.includes('data:image/')
                const hasIMG = firstChapter.content.includes('IMG:')
                const hasMarker = firstChapter.content.includes('[[IMAGE:')

                console.log('Has data:image/:', hasBase64)
                console.log('Has IMG: prefix:', hasIMG)
                console.log('Has [[IMAGE:]] markers:', hasMarker)

                if (hasBase64 || hasIMG) {
                    console.error('🔥 PROBLEM: Base64 data still in chapter content!')
                    console.log('Need to re-upload this book to use new parser')
                }
            }
        })
}
