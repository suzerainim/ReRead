export interface Note {
    id: string
    chapterIndex: number
    pageIndex: number
    text: string
    description: string
    createdAt: number
}

export interface Bookmark {
    chapterIndex: number
    pageIndex: number
}
