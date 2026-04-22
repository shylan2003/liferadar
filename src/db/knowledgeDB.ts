import { getDB } from './database'
import type { Book, BookNote, MediaRecord, Note, NoteFolder } from '../types'
import { generateId } from '../utils/id'

// ========== 书籍 ==========

export async function getBooks(
  userId: string,
  status?: Book['status']
): Promise<Book[]> {
  const db = getDB(userId)
  let books = await db.books.orderBy('createdAt').reverse().toArray()
  if (status) books = books.filter(b => b.status === status)
  return books
}

export async function addBook(
  userId: string,
  data: Omit<Book, 'id' | 'createdAt'>
): Promise<Book> {
  const db = getDB(userId)
  const book: Book = { ...data, id: generateId('book'), createdAt: new Date() }
  await db.books.add(book)
  return book
}

export async function updateBook(
  userId: string,
  id: string,
  updates: Partial<Book>
): Promise<void> {
  const db = getDB(userId)
  if (updates.status === 'done' && !updates.completedAt) {
    updates.completedAt = new Date()
  }
  await db.books.update(id, updates)
}

export async function deleteBook(userId: string, id: string): Promise<void> {
  const db = getDB(userId)
  await db.books.delete(id)
  await db.bookNotes.where('bookId').equals(id).delete()
}

export async function getBookNotes(userId: string, bookId: string): Promise<BookNote[]> {
  const db = getDB(userId)
  return await db.bookNotes.where('bookId').equals(bookId).toArray()
}

export async function addBookNote(
  userId: string,
  bookId: string,
  content: string
): Promise<BookNote> {
  const db = getDB(userId)
  const note: BookNote = {
    id: generateId('bn'),
    bookId,
    content,
    date: new Date(),
  }
  await db.bookNotes.add(note)
  return note
}

export async function deleteBookNote(userId: string, id: string): Promise<void> {
  const db = getDB(userId)
  await db.bookNotes.delete(id)
}

// ========== 媒体记录 ==========

export async function getMediaRecords(
  userId: string,
  type?: MediaRecord['type']
): Promise<MediaRecord[]> {
  const db = getDB(userId)
  let records = await db.mediaRecords.orderBy('createdAt').reverse().toArray()
  if (type) records = records.filter(r => r.type === type)
  return records
}

export async function addMediaRecord(
  userId: string,
  data: Omit<MediaRecord, 'id' | 'createdAt'>
): Promise<MediaRecord> {
  const db = getDB(userId)
  const record: MediaRecord = {
    ...data,
    id: generateId('media'),
    createdAt: new Date(),
  }
  await db.mediaRecords.add(record)
  return record
}

export async function updateMediaRecord(
  userId: string,
  id: string,
  updates: Partial<MediaRecord>
): Promise<void> {
  const db = getDB(userId)
  await db.mediaRecords.update(id, updates)
}

export async function deleteMediaRecord(
  userId: string,
  id: string
): Promise<void> {
  const db = getDB(userId)
  await db.mediaRecords.delete(id)
  await db.mediaNotes.where('mediaId').equals(id).delete()
}

// ========== 小记 ==========

export async function getNoteFolders(userId: string): Promise<NoteFolder[]> {
  const db = getDB(userId)
  const folders = await db.noteFolders.toArray()
  if (folders.length === 0) {
    await initDefaultFolders(userId)
    return await db.noteFolders.toArray()
  }
  return folders
}

async function initDefaultFolders(userId: string) {
  const db = getDB(userId)
  const defaults: NoteFolder[] = [
    { id: generateId('nf'), name: '灵感', icon: '💡', createdAt: new Date() },
    { id: generateId('nf'), name: '工作思考', icon: '💼', createdAt: new Date() },
    { id: generateId('nf'), name: '读书摘录', icon: '📖', createdAt: new Date() },
    { id: generateId('nf'), name: '生活感悟', icon: '🌱', createdAt: new Date() },
    { id: generateId('nf'), name: '目标与梦想', icon: '🎯', createdAt: new Date() },
  ]
  await db.noteFolders.bulkAdd(defaults)
}

export async function addNoteFolder(
  userId: string,
  name: string,
  icon: string
): Promise<NoteFolder> {
  const db = getDB(userId)
  const folder: NoteFolder = {
    id: generateId('nf'),
    name,
    icon,
    createdAt: new Date(),
  }
  await db.noteFolders.add(folder)
  return folder
}

export async function getNotes(
  userId: string,
  options?: { folder?: string; tag?: string; search?: string }
): Promise<Note[]> {
  const db = getDB(userId)
  let notes = await db.notes.orderBy('updatedAt').reverse().toArray()

  if (options?.folder) {
    notes = notes.filter(n => n.folder === options.folder)
  }
  if (options?.tag) {
    notes = notes.filter(n => n.tags.includes(options.tag!))
  }
  if (options?.search) {
    const keyword = options.search.toLowerCase()
    notes = notes.filter(n =>
      n.title.toLowerCase().includes(keyword) ||
      n.content.toLowerCase().includes(keyword)
    )
  }

  return notes
}

export async function addNote(
  userId: string,
  data: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Note> {
  const db = getDB(userId)
  const note: Note = {
    ...data,
    id: generateId('note'),
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  await db.notes.add(note)
  return note
}

export async function updateNote(
  userId: string,
  id: string,
  updates: Partial<Note>
): Promise<void> {
  const db = getDB(userId)
  await db.notes.update(id, { ...updates, updatedAt: new Date() })
}

export async function deleteNote(userId: string, id: string): Promise<void> {
  const db = getDB(userId)
  await db.notes.delete(id)
}